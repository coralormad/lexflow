-- Correos escritos con IA. Comparten con la lectura el registro de uso y el límite de 20 por hora. El texto propuesto no se guarda.
alter table public.lecturas
  alter column documento_id drop not null,
  add column expediente_id uuid,
  add foreign key (despacho_id, expediente_id) references public.expedientes (despacho_id, id),
  add constraint lecturas_de_que check (num_nonnulls(documento_id, expediente_id) = 1);
create index on public.lecturas (expediente_id);

-- Devuelve lo mínimo para escribir al cliente: sin NIF, teléfono ni correo, sin las anotaciones internas del despacho y sin lo que el cliente contó en la web.
create function public.iniciar_correo(expediente uuid) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  d uuid := private.mi_despacho();
  e public.expedientes;
  nueva uuid;
begin
  select * into e from public.expedientes x where x.id = expediente and x.despacho_id = d;
  if not found then
    raise exception 'El expediente no existe' using errcode = 'LX404';
  end if;
  perform pg_advisory_xact_lock(hashtext('lecturas' || d));
  if (select count(*) from public.lecturas l where l.despacho_id = d and l.iniciada_en > now() - interval '1 hour') >= 20 then
    raise exception 'Demasiados usos de la IA' using errcode = 'LX429';
  end if;
  insert into public.lecturas (despacho_id, expediente_id, usuario_id) values (d, e.id, (select auth.uid())) returning id into nueva;
  return jsonb_build_object('uso', nueva, 'datos', jsonb_build_object(
    'hoy', private.hoy(d), 'asunto', e.titulo, 'referencia', e.referencia, 'materia', e.materia, 'fase', e.fase,
    'cuantia', e.cuantia::text, 'organo', e.organo, 'contrario', e.contrario, 'procurador', e.procurador,
    'fecha_limite', e.fecha_limite, 'que_vence', e.asunto_vencimiento,
    'documentos_que_faltan', coalesce((select jsonb_agg(r.nombre order by r.orden) from public.documentos_requeridos r where r.expediente_id = e.id and not r.recibido), '[]'),
    'documentos_recibidos', coalesce((select jsonb_agg(r.nombre order by r.orden) from public.documentos_requeridos r where r.expediente_id = e.id and r.recibido), '[]'),
    -- Igual que NO_SE_ENVIA, en redaccion.ts.
    'novedades', coalesce((select jsonb_agg(jsonb_build_object('fecha', a.fecha, 'texto', a.texto) order by a.fecha desc, a.orden desc) from (
      select * from public.actuaciones x where x.expediente_id = e.id
        and x.texto !~ '^(Ficha actualizada|Posible conflicto|Nota:|Tarea |Documento necesario|Documento de nuevo|Se ha deshecho|Relato del cliente|Respuestas del cliente)'
      order by x.fecha desc, x.orden desc limit 15) a), '[]')));
end $$;

create function public.cerrar_correo(uso uuid, modelo text, entrada int, salida int) returns void
language sql security definer set search_path = ''
as $$
  update public.lecturas x set terminada_en = now(), modelo = cerrar_correo.modelo, tokens_entrada = entrada, tokens_salida = salida
  where x.id = uso and x.usuario_id = (select auth.uid()) and x.expediente_id is not null and x.terminada_en is null
$$;

revoke all on function public.iniciar_correo(uuid), public.cerrar_correo(uuid, text, int, int) from public, anon, authenticated;
grant execute on function public.iniciar_correo(uuid), public.cerrar_correo(uuid, text, int, int) to authenticated;
