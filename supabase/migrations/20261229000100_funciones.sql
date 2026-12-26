-- Lectura y guardado. Se ejecutan con los permisos de quien llama, así que RLS sigue decidiendo.

create function private.cliente(c public.clientes) returns jsonb
language sql stable set search_path = ''
as $$
  select jsonb_build_object('id', c.id, 'tipo', c.tipo, 'nombre', c.nombre, 'nif', coalesce(c.nif, ''), 'contacto', coalesce(c.contacto, ''),
    'email', coalesce(c.email, ''), 'telefono', coalesce(c.telefono, ''), 'notas', coalesce(c.notas, ''))
$$;

create function public.cargar_datos() returns jsonb
language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object(
    'despacho', private.mi_despacho(),
    'usuario', (select nombre from public.perfiles where id = (select auth.uid())),
    'clientes', coalesce((select jsonb_agg(private.cliente(c) order by c.nombre) from public.clientes c), '[]'),
    'consultas', coalesce((
      select jsonb_agg(jsonb_build_object('id', q.id, 'fecha', q.fecha, 'asunto', q.asunto, 'respuestas', q.respuestas,
        'relato', q.relato, 'tiene', to_jsonb(q.tiene), 'nombre', q.nombre, 'email', q.email) order by q.recibida_en desc)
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

create function public.guardar_cliente(c jsonb) returns void
language sql security invoker set search_path = ''
as $$
  insert into public.clientes (id, tipo, nombre, nif, contacto, email, telefono, notas)
  values ((c->>'id')::uuid, c->>'tipo', c->>'nombre', nullif(c->>'nif', ''), nullif(c->>'contacto', ''), nullif(c->>'email', ''), nullif(c->>'telefono', ''), nullif(c->>'notas', ''))
  on conflict (id) do update set tipo = excluded.tipo, nombre = excluded.nombre, nif = excluded.nif, contacto = excluded.contacto,
    email = excluded.email, telefono = excluded.telefono, notas = excluded.notas
$$;

-- Guarda el expediente completo en una sola operación: o entra todo o no entra nada.
-- La cronología solo crece. Si alguien lo cambió antes, falla con LX409.
create function public.guardar_expediente(e jsonb, cliente_nuevo jsonb default null, consulta uuid default null) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  exp uuid := (e->>'id')::uuid;
  f jsonb := e->'ficha';
  r public.expedientes;
begin
  if consulta is not null then
    update public.consultas set estado = 'aceptada' where id = consulta and estado = 'nueva';
    if not found then
      raise exception 'La consulta ya se ha atendido' using errcode = 'LX409';
    end if;
  end if;
  if cliente_nuevo is not null then
    perform public.guardar_cliente(cliente_nuevo);
  end if;

  if (e->>'version')::int = 0 then
    insert into public.expedientes (id, cliente_id, titulo, materia, fase, estado, responsable, contrario, organo, procurador, cuantia, fecha_limite, asunto_vencimiento)
    values (exp, (e->'cliente'->>'id')::uuid, e->>'titulo', e->>'materia', e->>'fase', e->>'estado', e->>'responsable', f->>'contrario', f->>'organo',
      f->>'procurador', (f->>'cuantia')::numeric, (f->>'fechaLimite')::date, e->>'asuntoVencimiento')
    returning * into r;
  else
    update public.expedientes set cliente_id = (e->'cliente'->>'id')::uuid, titulo = e->>'titulo', materia = e->>'materia', fase = e->>'fase',
      estado = e->>'estado', responsable = e->>'responsable', contrario = f->>'contrario', organo = f->>'organo', procurador = f->>'procurador',
      cuantia = (f->>'cuantia')::numeric, fecha_limite = (f->>'fechaLimite')::date, asunto_vencimiento = e->>'asuntoVencimiento', version = version + 1
    where id = exp and version = (e->>'version')::int
    returning * into r;
    if not found then
      raise exception 'El expediente ha cambiado' using errcode = 'LX409';
    end if;
  end if;

  insert into public.documentos_requeridos (id, expediente_id, nombre, recibido, solicitado_el)
  select (x->>'id')::uuid, exp, x->>'nombre', (x->>'recibido')::boolean, (x->>'solicitadoEl')::date
  from jsonb_array_elements(e->'requeridos') with ordinality t(x, n) order by n
  on conflict (id) do update set nombre = excluded.nombre, recibido = excluded.recibido, solicitado_el = excluded.solicitado_el;

  delete from public.tareas where expediente_id = exp and id not in (select (x->>'id')::uuid from jsonb_array_elements(e->'tareas') x);
  insert into public.tareas (id, expediente_id, titulo, vence, hecha)
  select (x->>'id')::uuid, exp, x->>'titulo', (x->>'vence')::date, (x->>'hecha')::boolean
  from jsonb_array_elements(e->'tareas') with ordinality t(x, n) order by n
  on conflict (id) do update set titulo = excluded.titulo, vence = excluded.vence, hecha = excluded.hecha;

  -- Llegan de la más nueva a la más antigua: se insertan al revés para conservar el orden.
  insert into public.actuaciones (id, expediente_id, fecha, texto)
  select (x->>'id')::uuid, exp, (x->>'fecha')::date, x->>'texto'
  from jsonb_array_elements(e->'actuaciones') with ordinality t(x, n) order by n desc
  on conflict (id) do nothing;

  if jsonb_typeof(e->'borrador') = 'object' then
    insert into public.borradores (expediente_id, asunto, texto, aprobado)
    values (exp, e->'borrador'->>'asunto', e->'borrador'->>'texto', (e->'borrador'->>'aprobado')::boolean)
    on conflict (expediente_id) do update set asunto = excluded.asunto, texto = excluded.texto, aprobado = excluded.aprobado;
  end if;

  insert into public.documentos (id, expediente_id, titulo, tipo, fecha, paginas, ruta, mime, tamano)
  select (x->>'id')::uuid, exp, x->>'titulo', x->>'tipo', (x->>'fecha')::date, x->'paginas', x->>'ruta', x->>'mime', (x->>'tamano')::bigint
  from jsonb_array_elements(e->'documentos') with ordinality t(x, n) order by n desc
  on conflict (id) do nothing;
  insert into public.extracciones (id, documento_id, campo, valor, cita, estado)
  select (x->>'id')::uuid, (d->>'id')::uuid, x->>'campo', x->>'valor', x->>'cita', x->>'estado'
  from jsonb_array_elements(e->'documentos') with ordinality t(d, n), jsonb_array_elements(d->'extracciones') with ordinality u(x, m) order by n, m
  on conflict (id) do update set valor = excluded.valor, estado = excluded.estado;

  return jsonb_build_object('referencia', r.referencia, 'version', r.version);
end $$;

-- Única puerta para quien no tiene cuenta: solo escribe, con límites, y no puede leer nada.
create function public.enviar_consulta(asunto text, respuestas jsonb, relato text, tiene text[], nombre text, email text) returns void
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
  insert into public.consultas (despacho_id, fecha, asunto, respuestas, relato, tiene, nombre, email)
  values (d, private.hoy(d), asunto, (select coalesce(jsonb_object_agg(key, value), '{}') from jsonb_each_text(respuestas)), trim(relato), tiene, trim(nombre), trim(email));
end $$;

revoke all on function private.cliente(public.clientes) from public;
grant execute on function private.cliente(public.clientes) to authenticated;
revoke all on function public.cargar_datos(), public.guardar_cliente(jsonb), public.guardar_expediente(jsonb, jsonb, uuid),
  public.enviar_consulta(text, jsonb, text, text[], text, text) from public, anon, authenticated;
grant execute on function public.cargar_datos(), public.guardar_cliente(jsonb), public.guardar_expediente(jsonb, jsonb, uuid) to authenticated;
grant execute on function public.enviar_consulta(text, jsonb, text, text[], text, text) to anon, authenticated;

-- Almacén privado de archivos: cada ruta empieza por el despacho y el expediente.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documentos', 'documentos', false, 20971520, array['application/pdf', 'image/jpeg', 'image/png', 'text/plain',
  'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']);
create policy "Ver los archivos de mi despacho" on storage.objects for select to authenticated
  using (bucket_id = 'documentos' and (storage.foldername(name))[1] = (select private.mi_despacho())::text);
create policy "Subir archivos a mi despacho" on storage.objects for insert to authenticated
  with check (bucket_id = 'documentos' and (storage.foldername(name))[1] = (select private.mi_despacho())::text);
