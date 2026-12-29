-- Pedir cita en la primera consulta. El cliente propone una hora y el despacho la confirma.

alter table public.consultas
  add column cita_fecha date,
  add column cita_hora time,
  add column cita_estado text check (cita_estado in ('pedida', 'confirmada', 'rechazada')),
  add constraint cita_completa check (num_nulls(cita_fecha, cita_hora, cita_estado) in (0, 3));
-- Pedir no reserva: si reservara, cualquiera podría agotar las horas desde la web. Solo ocupa una hora la cita confirmada.
create unique index consultas_cita_confirmada on public.consultas (despacho_id, cita_fecha, cita_hora)
  where cita_estado = 'confirmada' and estado <> 'archivada';

-- Único sitio que decide qué horas se ofrecen: de lunes a viernes, desde mañana y durante dos semanas. No conoce los festivos.
create function private.huecos(despacho uuid) returns table (fecha date, hora time)
language sql stable security definer set search_path = ''
as $$
  select x.dia, x.hora
  from (
    select private.hoy(despacho) + n as dia, h as hora
    from generate_series(1, 14) n, unnest(array['10:00', '11:00', '12:00', '16:00', '17:00']::time[]) h
  ) x
  where extract(isodow from x.dia) < 6 and not exists (
    select 1 from public.consultas c
    where c.despacho_id = despacho and c.cita_fecha = x.dia and c.cita_hora = x.hora and c.cita_estado = 'confirmada' and c.estado <> 'archivada')
  order by 1, 2
$$;
revoke all on function private.huecos(uuid) from public;

-- Para quien no tiene cuenta: solo las horas libres, sin decir quién ocupa las demás.
create function public.huecos_libres() returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('fecha', h.fecha, 'hora', to_char(h.hora, 'HH24:MI')) order by h.fecha, h.hora), '[]')
  from public.despachos d, private.huecos(d.id) h where d.recibe_consultas
$$;

-- Se puede rectificar: rechazar una confirmada o confirmar una rechazada.
create function public.responder_cita(consulta uuid, aceptar boolean) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update public.consultas c set cita_estado = case when aceptar then 'confirmada' else 'rechazada' end
  where c.id = consulta and c.despacho_id = private.mi_despacho() and c.estado = 'nueva'
    and c.cita_estado <> case when aceptar then 'confirmada' else 'rechazada' end;
  if not found then
    raise exception 'La cita ha cambiado' using errcode = 'LX409';
  end if;
exception when unique_violation then
  raise exception 'Esa hora ya está ocupada' using errcode = 'LX410';
end $$;

-- Igual que antes, con la cita.
create or replace function public.cargar_datos() returns jsonb
language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object(
    'despacho', private.mi_despacho(),
    'usuario', (select nombre from public.perfiles where id = (select auth.uid())),
    'clientes', coalesce((select jsonb_agg(private.cliente(c) order by c.nombre) from public.clientes c), '[]'),
    'consultas', coalesce((
      select jsonb_agg(jsonb_build_object('id', q.id, 'fecha', q.fecha, 'asunto', q.asunto, 'respuestas', q.respuestas,
        'relato', q.relato, 'tiene', to_jsonb(q.tiene), 'nombre', q.nombre, 'email', q.email,
        'cita', case when q.cita_estado is not null then jsonb_build_object('fecha', q.cita_fecha, 'hora', to_char(q.cita_hora, 'HH24:MI'), 'estado', q.cita_estado) end) order by q.recibida_en desc)
      from public.consultas q where q.estado = 'nueva'), '[]'),
    'expedientes', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', e.id, 'referencia', e.referencia, 'version', e.version, 'titulo', e.titulo, 'cliente', private.cliente(c),
        'materia', e.materia, 'fase', e.fase, 'estado', e.estado, 'responsable', e.responsable, 'asuntoVencimiento', e.asunto_vencimiento,
        'ficha', jsonb_build_object('cuantia', e.cuantia::text, 'organo', e.organo, 'contrario', e.contrario, 'procurador', e.procurador, 'fechaLimite', e.fecha_limite),
        'requeridos', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'nombre', r.nombre, 'recibido', r.recibido, 'solicitadoEl', r.solicitado_el) order by r.orden)
          from public.documentos_requeridos r where r.expediente_id = e.id), '[]'),
        'tareas', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'titulo', t.titulo, 'vence', t.vence, 'hecha', t.hecha) order by t.orden)
          from public.tareas t where t.expediente_id = e.id), '[]'),
        'actuaciones', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'fecha', a.fecha, 'texto', a.texto) order by a.fecha desc, a.orden desc)
          from public.actuaciones a where a.expediente_id = e.id), '[]'),
        'borrador', (select jsonb_build_object('asunto', b.asunto, 'texto', b.texto, 'aprobado', b.aprobado) from public.borradores b where b.expediente_id = e.id),
        'documentos', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'titulo', d.titulo, 'tipo', d.tipo, 'fecha', d.fecha, 'paginas', d.paginas,
          'ruta', d.ruta, 'mime', d.mime, 'tamano', d.tamano,
          'extracciones', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'campo', x.campo, 'valor', x.valor, 'cita', x.cita, 'estado', x.estado) order by x.orden)
            from public.extracciones x where x.documento_id = d.id), '[]')) order by d.fecha desc, d.orden desc)
          from public.documentos d where d.expediente_id = e.id), '[]')
      ) order by e.referencia)
      from public.expedientes e join public.clientes c on c.id = e.cliente_id), '[]')
  )
$$;

-- Se sustituye entera porque cambia su firma. Sin cita se llama igual que antes.
drop function public.enviar_consulta(text, jsonb, text, text[], text, text);
create function public.enviar_consulta(asunto text, respuestas jsonb, relato text, tiene text[], nombre text, email text,
  cita_fecha date default null, cita_hora time default null) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  d uuid := (select id from public.despachos where recibe_consultas);
begin
  if d is null then
    raise exception 'No se admiten consultas';
  end if;
  if (select count(*) from public.consultas c where c.despacho_id = d and c.recibida_en > now() - interval '1 hour') >= 30 then
    raise exception 'Demasiadas consultas' using errcode = 'LX429';
  end if;
  if jsonb_typeof(respuestas) is distinct from 'object' or length(respuestas::text) > 3000 or cardinality(tiene) > 20 or length(tiene::text) > 1000
    or length(trim(relato)) < 15 or length(trim(nombre)) < 1 or email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then
    raise exception 'Consulta no válida' using errcode = '22023';
  end if;
  if (cita_fecha is not null or cita_hora is not null)
    and not exists (select 1 from private.huecos(d) h where h.fecha = cita_fecha and h.hora = cita_hora) then
    raise exception 'Esa hora no está libre' using errcode = 'LX410';
  end if;
  insert into public.consultas (despacho_id, fecha, asunto, respuestas, relato, tiene, nombre, email, cita_fecha, cita_hora, cita_estado)
  values (d, private.hoy(d), asunto, (select coalesce(jsonb_object_agg(key, value), '{}') from jsonb_each_text(respuestas)), trim(relato), tiene, trim(nombre), trim(email),
    cita_fecha, cita_hora, case when cita_fecha is not null then 'pedida' end);
end $$;

revoke all on function public.huecos_libres(), public.responder_cita(uuid, boolean),
  public.enviar_consulta(text, jsonb, text, text[], text, text, date, time) from public, anon, authenticated;
grant execute on function public.responder_cita(uuid, boolean) to authenticated;
grant execute on function public.huecos_libres(), public.enviar_consulta(text, jsonb, text, text[], text, text, date, time) to anon, authenticated;
