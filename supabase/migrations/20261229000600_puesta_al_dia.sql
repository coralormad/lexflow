-- Puesta al día de un expediente con IA. Comparte con la lectura y los correos el registro de uso y el límite de 20 por hora.
alter table public.lecturas
  -- Identifica lo que se envió. Solo la tienen las puestas al día: si el expediente cambia, el resumen se ha quedado antiguo.
  add column huella text,
  -- Lo que propuso la IA, para no pagarlo dos veces. La aplicación comprueba las fuentes al enseñarlo.
  add column resultado jsonb,
  add constraint lecturas_puesta check ((huella is null or expediente_id is not null) and (resultado is null or huella is not null));

-- Un solo expediente, sin los datos de contacto, el NIF ni las notas de la ficha del cliente, y sin lo que contó en la web.
-- Lo que no cabe se queda fuera entero y se dice: nunca se recorta en silencio.
create function private.contexto_puesta(expediente uuid, despacho uuid) returns jsonb
language sql stable set search_path = ''
as $$
  with docs as (
    select d.*, sum(length(d.paginas::text)) over (order by d.fecha desc, d.orden desc) as acumulado
    from public.documentos d where d.expediente_id = expediente and d.despacho_id = despacho and d.paginas <> '[]'
  ), notas as (
    select a.*, sum(length(a.texto)) over (order by a.fecha desc, a.orden desc) as acumulado
    from public.actuaciones a where a.expediente_id = expediente and a.despacho_id = despacho
      -- Igual que en iniciar_correo: Privacidad promete que ninguna IA lee la consulta.
      and a.texto !~ '^(Relato|Respuestas) del cliente'
  )
  select jsonb_build_object(
    'titulo', e.titulo, 'referencia', e.referencia, 'cliente', c.nombre, 'materia', e.materia, 'estado', e.estado,
    'ficha', jsonb_build_object('fase', e.fase, 'cuantia', e.cuantia::text, 'organo', e.organo, 'contrario', e.contrario,
      'procurador', e.procurador, 'fechaLimite', e.fecha_limite, 'asuntoVencimiento', e.asunto_vencimiento),
    'documentos', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'titulo', d.titulo, 'tipo', d.tipo, 'fecha', d.fecha, 'paginas', d.paginas) order by d.fecha desc, d.orden desc)
      from docs d where d.acumulado <= 150000), '[]'),
    'documentos_omitidos', coalesce((select jsonb_agg(d.id order by d.fecha desc, d.orden desc) from docs d where d.acumulado > 150000), '[]'),
    'documentos_sin_leer', coalesce((select jsonb_agg(d.titulo order by d.fecha desc, d.orden desc)
      from public.documentos d where d.expediente_id = expediente and d.despacho_id = despacho and d.paginas = '[]'), '[]'),
    'actuaciones', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'fecha', a.fecha, 'texto', a.texto) order by a.fecha desc, a.orden desc)
      from notas a where a.acumulado <= 50000), '[]'),
    'actuaciones_omitidas', (select count(*) from notas a where a.acumulado > 50000),
    'tareas', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'titulo', t.titulo, 'vence', t.vence, 'hecha', t.hecha) order by t.orden)
      from public.tareas t where t.expediente_id = expediente and t.despacho_id = despacho), '[]'),
    'requeridos', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'nombre', r.nombre, 'recibido', r.recibido, 'solicitadoEl', r.solicitado_el) order by r.orden)
      from public.documentos_requeridos r where r.expediente_id = expediente and r.despacho_id = despacho), '[]'))
  from public.expedientes e join public.clientes c on c.id = e.cliente_id
  where e.id = expediente and e.despacho_id = despacho
$$;
revoke all on function private.contexto_puesta(uuid, uuid) from public;

create function public.iniciar_puesta(expediente uuid) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  d uuid := private.mi_despacho();
  datos jsonb := private.contexto_puesta(expediente, d);
  nueva uuid;
begin
  if datos is null then
    raise exception 'El expediente no existe' using errcode = 'LX404';
  end if;
  perform pg_advisory_xact_lock(hashtext('lecturas' || d));
  if (select count(*) from public.lecturas l where l.despacho_id = d and l.iniciada_en > now() - interval '1 hour') >= 20 then
    raise exception 'Demasiados usos de la IA' using errcode = 'LX429';
  end if;
  insert into public.lecturas (despacho_id, expediente_id, usuario_id, huella) values (d, expediente, (select auth.uid()), md5(datos::text)) returning id into nueva;
  return jsonb_build_object('uso', nueva, 'hoy', private.hoy(d), 'datos', datos);
end $$;

-- Sin resultado, solo anota el gasto. No toca el expediente: lo que se añada pasa por guardar_expediente, como cualquier cambio.
create function public.guardar_puesta(uso uuid, resultado jsonb, modelo text, entrada int, salida int) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if resultado is not null and (jsonb_typeof(resultado) <> 'object' or length(resultado::text) > 100000) then
    raise exception 'Resultado no válido' using errcode = '22023';
  end if;
  update public.lecturas x set terminada_en = now(), resultado = guardar_puesta.resultado, modelo = guardar_puesta.modelo, tokens_entrada = entrada, tokens_salida = salida
    where x.id = uso and x.despacho_id = private.mi_despacho() and x.usuario_id = (select auth.uid())
      and x.huella is not null and x.terminada_en is null and x.iniciada_en > now() - interval '10 minutes';
  if not found then
    raise exception 'La puesta al día no está abierta' using errcode = 'LX409';
  end if;
end $$;

-- La última de este expediente, con quién la pidió y si el expediente sigue igual. Nulo si no hay ninguna.
create function public.ver_puesta(expediente uuid) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('resultado', l.resultado, 'fecha', l.terminada_en, 'autor', p.nombre,
    'vigente', l.huella = md5(private.contexto_puesta(l.expediente_id, l.despacho_id)::text))
  from public.lecturas l left join public.perfiles p on p.id = l.usuario_id
  where l.expediente_id = expediente and l.despacho_id = private.mi_despacho() and l.resultado is not null
  order by l.terminada_en desc limit 1
$$;

revoke all on function public.iniciar_puesta(uuid), public.guardar_puesta(uuid, jsonb, text, int, int), public.ver_puesta(uuid) from public, anon, authenticated;
grant execute on function public.iniciar_puesta(uuid), public.guardar_puesta(uuid, jsonb, text, int, int), public.ver_puesta(uuid) to authenticated;
