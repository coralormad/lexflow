-- Generado por scripts/generar-instalacion.ts. No editar a mano.
begin;

-- Núcleo: despachos, usuarios, clientes, expedientes, documentos y consultas.
-- Cada fila pertenece a un despacho y solo la ve su equipo.

create schema if not exists private;
revoke all on schema private from public;

create table public.despachos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (length(trim(nombre)) between 1 and 120),
  -- Solo para la demostración: si está vacía se usa la fecha real.
  fecha_simulada date,
  recibe_consultas boolean not null default false
);
-- Las consultas de la web llegan a un único despacho.
create unique index on public.despachos (recibe_consultas) where recibe_consultas;

create table public.perfiles (
  id uuid primary key references auth.users (id) on delete cascade,
  despacho_id uuid not null references public.despachos (id),
  nombre text not null check (length(trim(nombre)) between 1 and 120),
  rol text not null default 'abogado' check (rol in ('socio', 'abogado', 'administrativo'))
);
create index on public.perfiles (despacho_id);

-- Se ejecuta con permisos propios para que las políticas de perfiles no se llamen a sí mismas.
create function private.mi_despacho() returns uuid
language sql stable security definer set search_path = ''
as $$ select despacho_id from public.perfiles where id = (select auth.uid()) $$;
revoke all on function private.mi_despacho() from public;
grant usage on schema private to authenticated;
grant execute on function private.mi_despacho() to authenticated;

create function private.hoy(despacho uuid) returns date
language sql stable security definer set search_path = ''
as $$
  select coalesce((select fecha_simulada from public.despachos where id = despacho), (now() at time zone 'Europe/Madrid')::date)
$$;
revoke all on function private.hoy(uuid) from public;
grant execute on function private.hoy(uuid) to authenticated;

create table public.clientes (
  id uuid primary key default gen_random_uuid(),
  despacho_id uuid not null default private.mi_despacho() references public.despachos (id),
  tipo text not null check (tipo in ('persona', 'empresa')),
  nombre text not null check (length(trim(nombre)) between 1 and 160),
  nif text check (nif ~ '^[0-9A-Z]{9}$'),
  contacto text check (length(contacto) <= 160),
  email text check (length(email) <= 160),
  telefono text check (length(telefono) <= 40),
  notas text check (length(notas) <= 4000),
  creado_en timestamptz not null default now(),
  unique (despacho_id, id),
  unique (despacho_id, nif)
);

create table private.contadores (
  despacho_id uuid not null references public.despachos (id),
  anio int not null,
  ultimo int not null,
  primary key (despacho_id, anio)
);

create table public.expedientes (
  id uuid primary key default gen_random_uuid(),
  despacho_id uuid not null default private.mi_despacho() references public.despachos (id),
  cliente_id uuid not null,
  referencia text not null default '',
  titulo text not null check (length(trim(titulo)) between 1 and 160),
  materia text not null,
  fase text not null,
  estado text not null default 'abierto' check (estado in ('abierto', 'cerrado')),
  responsable text not null,
  contrario text,
  organo text,
  procurador text,
  cuantia numeric(14, 2) check (cuantia >= 0),
  fecha_limite date,
  asunto_vencimiento text,
  -- Sube con cada guardado: evita pisar los cambios de otra persona.
  version int not null default 1,
  creado_en timestamptz not null default now(),
  unique (despacho_id, id),
  unique (despacho_id, referencia),
  -- Clave compuesta: impide vincular un cliente de otro despacho.
  foreign key (despacho_id, cliente_id) references public.clientes (despacho_id, id)
);
create index on public.expedientes (despacho_id, cliente_id);

-- Numera por despacho y año (2027/0001) sin repetir aunque dos personas guarden a la vez.
create function private.numerar_expediente() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  a int := extract(year from private.hoy(new.despacho_id));
  n int;
begin
  insert into private.contadores as c (despacho_id, anio, ultimo) values (new.despacho_id, a, 1)
  on conflict (despacho_id, anio) do update set ultimo = c.ultimo + 1
  returning ultimo into n;
  new.referencia := a || '/' || lpad(n::text, 4, '0');
  return new;
end $$;
revoke all on function private.numerar_expediente() from public;
create trigger numerar before insert on public.expedientes
for each row execute function private.numerar_expediente();

create table public.actuaciones (
  id uuid primary key default gen_random_uuid(),
  despacho_id uuid not null default private.mi_despacho(),
  expediente_id uuid not null,
  fecha date not null,
  texto text not null check (length(texto) between 1 and 8000),
  autor uuid default auth.uid() references public.perfiles (id) on delete set null,
  orden bigint generated always as identity,
  foreign key (despacho_id, expediente_id) references public.expedientes (despacho_id, id)
);
create index on public.actuaciones (despacho_id, expediente_id, fecha desc, orden desc);

create table public.tareas (
  id uuid primary key default gen_random_uuid(),
  despacho_id uuid not null default private.mi_despacho(),
  expediente_id uuid not null,
  titulo text not null check (length(trim(titulo)) between 1 and 300),
  vence date not null,
  hecha boolean not null default false,
  orden bigint generated always as identity,
  foreign key (despacho_id, expediente_id) references public.expedientes (despacho_id, id)
);
create index on public.tareas (despacho_id, expediente_id);

create table public.documentos_requeridos (
  id uuid primary key default gen_random_uuid(),
  despacho_id uuid not null default private.mi_despacho(),
  expediente_id uuid not null,
  nombre text not null check (length(trim(nombre)) between 1 and 200),
  recibido boolean not null default false,
  solicitado_el date,
  orden bigint generated always as identity,
  foreign key (despacho_id, expediente_id) references public.expedientes (despacho_id, id)
);
create index on public.documentos_requeridos (despacho_id, expediente_id);

create table public.borradores (
  expediente_id uuid primary key,
  despacho_id uuid not null default private.mi_despacho(),
  asunto text not null check (length(asunto) <= 300),
  texto text not null check (length(texto) <= 8000),
  aprobado boolean not null default false,
  foreign key (despacho_id, expediente_id) references public.expedientes (despacho_id, id)
);

create table public.documentos (
  id uuid primary key default gen_random_uuid(),
  despacho_id uuid not null default private.mi_despacho(),
  expediente_id uuid not null,
  titulo text not null check (length(trim(titulo)) between 1 and 200),
  tipo text not null,
  fecha date not null,
  -- Texto leído, por páginas y párrafos. Vacío si aún no se ha leído.
  paginas jsonb not null default '[]',
  -- Archivo en el almacén privado. Nulo en los documentos de ejemplo sin archivo.
  ruta text unique,
  mime text,
  tamano bigint,
  orden bigint generated always as identity,
  unique (despacho_id, id),
  foreign key (despacho_id, expediente_id) references public.expedientes (despacho_id, id),
  check (ruta is null or ruta like despacho_id || '/' || expediente_id || '/%')
);
create index on public.documentos (despacho_id, expediente_id);

create table public.extracciones (
  id uuid primary key default gen_random_uuid(),
  despacho_id uuid not null default private.mi_despacho(),
  documento_id uuid not null,
  campo text not null check (campo in ('cuantia', 'organo', 'contrario', 'procurador', 'fechaLimite', 'tarea')),
  valor text not null check (length(valor) <= 1000),
  cita text not null check (length(cita) <= 2000),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'aprobada', 'descartada')),
  orden bigint generated always as identity,
  foreign key (despacho_id, documento_id) references public.documentos (despacho_id, id)
);
create index on public.extracciones (despacho_id, documento_id);

-- Las consultas de la web entrarán por una función del servidor, nunca directamente.
create table public.consultas (
  id uuid primary key default gen_random_uuid(),
  despacho_id uuid not null references public.despachos (id),
  recibida_en timestamptz not null default now(),
  fecha date not null,
  asunto text not null check (length(asunto) <= 40),
  respuestas jsonb not null default '{}',
  relato text not null check (length(relato) <= 2000),
  tiene text[] not null default '{}',
  nombre text not null check (length(nombre) <= 80),
  email text not null check (length(email) <= 120),
  estado text not null default 'nueva' check (estado in ('nueva', 'aceptada', 'archivada'))
);
create index on public.consultas (despacho_id, estado);

-- Permisos: se retira todo y se concede lo justo. Clientes y expedientes no se borran: los expedientes se cierran.
revoke all on all tables in schema public from anon, authenticated;
grant select on public.despachos, public.perfiles to authenticated;
grant select, insert, update on public.clientes, public.tareas, public.documentos_requeridos, public.borradores, public.documentos, public.extracciones to authenticated;
grant select, insert on public.expedientes to authenticated;
-- La referencia la asigna la base de datos y no se puede cambiar.
grant update (cliente_id, titulo, materia, fase, estado, responsable, contrario, organo, procurador, cuantia, fecha_limite, asunto_vencimiento, version) on public.expedientes to authenticated;
grant delete on public.tareas to authenticated;
grant select, insert on public.actuaciones to authenticated;
grant select on public.consultas to authenticated;
grant update (estado) on public.consultas to authenticated;

alter table public.despachos enable row level security;
alter table public.perfiles enable row level security;
alter table public.clientes enable row level security;
alter table public.expedientes enable row level security;
alter table public.actuaciones enable row level security;
alter table public.tareas enable row level security;
alter table public.documentos_requeridos enable row level security;
alter table public.borradores enable row level security;
alter table public.documentos enable row level security;
alter table public.extracciones enable row level security;
alter table public.consultas enable row level security;

create policy "Ver mi despacho" on public.despachos for select to authenticated
  using (id = (select private.mi_despacho()));

create policy "Borrar las de mi despacho" on public.tareas for delete to authenticated
  using (despacho_id = (select private.mi_despacho()));

do $$
declare t text;
begin
  foreach t in array array['perfiles', 'clientes', 'expedientes', 'actuaciones', 'tareas', 'documentos_requeridos', 'borradores', 'documentos', 'extracciones', 'consultas'] loop
    execute format('create policy "Ver los de mi despacho" on public.%I for select to authenticated using (despacho_id = (select private.mi_despacho()))', t);
  end loop;
  foreach t in array array['clientes', 'expedientes', 'actuaciones', 'tareas', 'documentos_requeridos', 'borradores', 'documentos', 'extracciones'] loop
    execute format('create policy "Crear en mi despacho" on public.%I for insert to authenticated with check (despacho_id = (select private.mi_despacho()))', t);
  end loop;
  foreach t in array array['clientes', 'expedientes', 'tareas', 'documentos_requeridos', 'borradores', 'documentos', 'extracciones', 'consultas'] loop
    execute format('create policy "Editar los de mi despacho" on public.%I for update to authenticated using (despacho_id = (select private.mi_despacho())) with check (despacho_id = (select private.mi_despacho()))', t);
  end loop;
end $$;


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


-- Lectura de documentos con IA. La función del servidor pide permiso aquí antes de gastar y guarda aquí el resultado.

create table public.lecturas (
  id uuid primary key default gen_random_uuid(),
  despacho_id uuid not null,
  documento_id uuid not null,
  usuario_id uuid not null,
  iniciada_en timestamptz not null default now(),
  -- Vacío si no llegó a terminar.
  terminada_en timestamptz,
  modelo text,
  tokens_entrada int,
  tokens_salida int,
  foreign key (despacho_id, documento_id) references public.documentos (despacho_id, id)
);
create index on public.lecturas (despacho_id, iniciada_en);
create index on public.lecturas (documento_id);
revoke all on public.lecturas from anon, authenticated;
grant select on public.lecturas to authenticated;
alter table public.lecturas enable row level security;
create policy "Ver las de mi despacho" on public.lecturas for select to authenticated
  using (despacho_id = (select private.mi_despacho()));

-- Comprueba que el documento es del despacho y limita el gasto: 20 lecturas por hora.
create function public.iniciar_lectura(documento uuid) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  d uuid := private.mi_despacho();
  doc public.documentos;
  nueva uuid;
begin
  select * into doc from public.documentos where id = documento and despacho_id = d and ruta is not null;
  if not found then
    raise exception 'El documento no existe' using errcode = 'LX404';
  end if;
  if doc.paginas <> '[]' then
    raise exception 'El documento ya se ha leído' using errcode = 'LX409';
  end if;
  perform pg_advisory_xact_lock(hashtext('lecturas' || d));
  if (select count(*) from public.lecturas l where l.despacho_id = d and l.iniciada_en > now() - interval '1 hour') >= 20 then
    raise exception 'Demasiadas lecturas' using errcode = 'LX429';
  end if;
  insert into public.lecturas (despacho_id, documento_id, usuario_id) values (d, documento, (select auth.uid())) returning id into nueva;
  return jsonb_build_object('lectura', nueva, 'ruta', doc.ruta, 'mime', doc.mime, 'cliente',
    (select c.nombre from public.expedientes e join public.clientes c on c.id = e.cliente_id where e.id = doc.expediente_id));
end $$;

-- Guarda el texto y las propuestas. Todas quedan pendientes: la ficha no cambia hasta que alguien las apruebe.
create function public.guardar_lectura(lectura uuid, paginas jsonb, datos jsonb, modelo text, entrada int, salida int) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  l public.lecturas;
  doc public.documentos;
begin
  update public.lecturas x set terminada_en = now(), modelo = guardar_lectura.modelo, tokens_entrada = entrada, tokens_salida = salida
    where x.id = lectura and x.despacho_id = private.mi_despacho() and x.usuario_id = (select auth.uid())
      and x.terminada_en is null and x.iniciada_en > now() - interval '10 minutes'
    returning * into l;
  if not found then
    raise exception 'La lectura no está abierta' using errcode = 'LX409';
  end if;
  if jsonb_typeof(paginas) is distinct from 'array' or jsonb_array_length(paginas) = 0 or length(paginas::text) > 1000000
    or jsonb_typeof(datos) is distinct from 'array' or jsonb_array_length(datos) > 30 then
    raise exception 'Lectura no válida' using errcode = '22023';
  end if;
  update public.documentos x set paginas = guardar_lectura.paginas
    where x.id = l.documento_id and x.despacho_id = l.despacho_id and x.paginas = '[]'
    returning * into doc;
  if not found then
    raise exception 'El documento ya se ha leído' using errcode = 'LX409';
  end if;
  insert into public.extracciones (despacho_id, documento_id, campo, valor, cita)
  select l.despacho_id, doc.id, x->>'campo', x->>'valor', x->>'cita' from jsonb_array_elements(datos) with ordinality t(x, n) order by n;
  insert into public.actuaciones (despacho_id, expediente_id, fecha, texto)
  values (l.despacho_id, doc.expediente_id, private.hoy(l.despacho_id), 'Documento leído con IA: ' || doc.titulo);
end $$;

revoke all on function public.iniciar_lectura(uuid), public.guardar_lectura(uuid, jsonb, jsonb, text, int, int) from public, anon, authenticated;
grant execute on function public.iniciar_lectura(uuid), public.guardar_lectura(uuid, jsonb, jsonb, text, int, int) to authenticated;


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


-- Conexión estable con Google e invitación a la cita. Habla con Google la función `google-calendar`, con los permisos de quien llama.

-- El permiso llega ya cifrado y atado a su usuario: aquí nadie puede leerlo ni usar el de otra persona.
create table private.conexiones_google (
  usuario_id uuid primary key references public.perfiles (id) on delete cascade,
  -- Vacío al desconectar. Los calendarios se recuerdan para no crear otros al volver y poder retirar lo enviado.
  permiso text check (length(permiso) between 20 and 4000),
  calendario_tareas text check (length(calendario_tareas) <= 300),
  calendario_citas text check (length(calendario_citas) <= 300),
  conectada_en timestamptz not null default now()
);
revoke all on private.conexiones_google from public, anon, authenticated;
alter table private.conexiones_google enable row level security;

-- Qué invitaciones tiene el cliente y en la cuenta de quién están: solo desde esa se pueden retirar.
create table public.invitaciones (
  consulta_id uuid primary key references public.consultas (id) on delete cascade,
  despacho_id uuid not null references public.despachos (id),
  usuario_id uuid not null references public.perfiles (id) on delete cascade,
  enviada boolean not null default false
);
create index on public.invitaciones (despacho_id);
create index on public.invitaciones (usuario_id);
revoke all on public.invitaciones from anon, authenticated;
grant select on public.invitaciones to authenticated;
alter table public.invitaciones enable row level security;
create policy "Ver las de mi despacho" on public.invitaciones for select to authenticated
  using (despacho_id = (select private.mi_despacho()));

create function public.google_conectado() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from private.conexiones_google g where g.usuario_id = (select auth.uid()) and g.permiso is not null)
$$;

create function public.conexion_google() returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('usuario', usuario_id, 'permiso', permiso, 'calendario', calendario_tareas)
  from private.conexiones_google where usuario_id = (select auth.uid()) and permiso is not null
$$;

create function public.guardar_conexion_google(permiso text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if private.mi_despacho() is null then
    raise exception 'La cuenta no tiene despacho' using errcode = 'LX404';
  end if;
  insert into private.conexiones_google as g (usuario_id, permiso) values ((select auth.uid()), guardar_conexion_google.permiso)
  on conflict (usuario_id) do update set permiso = excluded.permiso, conectada_en = now();
end $$;

create function public.borrar_conexion_google() returns void
language sql security definer set search_path = ''
as $$
  update private.conexiones_google set permiso = null where usuario_id = (select auth.uid())
$$;

-- Sin consulta, el calendario de tareas propio. Con ella, el de citas de quien guarda esa invitación.
create function public.guardar_calendario_google(calendario text, consulta uuid default null) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if consulta is null then
    update private.conexiones_google set calendario_tareas = calendario where usuario_id = (select auth.uid());
  else
    update private.conexiones_google g set calendario_citas = calendario from public.invitaciones i
    where i.consulta_id = consulta and i.despacho_id = private.mi_despacho() and g.usuario_id = i.usuario_id;
  end if;
end $$;

-- Dice qué debe haber en Google según el estado guardado, no según quien llama. Una cita solo está en una cuenta: así no se invita dos veces.
create function public.preparar_invitacion(consulta uuid) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  c public.consultas;
  confirmada boolean;
begin
  select * into c from public.consultas x where x.id = consulta and x.despacho_id = private.mi_despacho() and x.cita_estado is not null;
  if not found then
    raise exception 'La cita no existe' using errcode = 'LX404';
  end if;
  confirmada := c.cita_estado = 'confirmada' and c.estado <> 'archivada';
  if confirmada then
    insert into public.invitaciones as i (consulta_id, despacho_id, usuario_id) values (c.id, c.despacho_id, (select auth.uid()))
    on conflict (consulta_id) do update set usuario_id = excluded.usuario_id
      where not i.enviada and not exists (select 1 from private.conexiones_google g where g.usuario_id = i.usuario_id and g.permiso is not null);
  end if;
  return (
    select jsonb_build_object('confirmada', confirmada, 'enviada', coalesce(i.enviada, false), 'fecha', c.cita_fecha, 'hora', to_char(c.cita_hora, 'HH24:MI'),
      'nombre', c.nombre, 'email', c.email, 'despacho', d.nombre, 'demostracion', d.fecha_simulada is not null,
      'usuario', g.usuario_id, 'permiso', g.permiso, 'calendario', g.calendario_citas)
    from public.despachos d
      left join public.invitaciones i on i.consulta_id = c.id
      left join private.conexiones_google g on g.usuario_id = i.usuario_id and g.permiso is not null
    where d.id = c.despacho_id);
end $$;

create function public.anotar_invitacion(consulta uuid, enviada boolean) returns void
language sql security definer set search_path = ''
as $$
  update public.invitaciones i set enviada = anotar_invitacion.enviada where i.consulta_id = consulta and i.despacho_id = private.mi_despacho()
$$;

revoke all on function public.google_conectado(), public.conexion_google(), public.guardar_conexion_google(text), public.borrar_conexion_google(),
  public.guardar_calendario_google(text, uuid), public.preparar_invitacion(uuid), public.anotar_invitacion(uuid, boolean) from public, anon, authenticated;
grant execute on function public.google_conectado(), public.conexion_google(), public.guardar_conexion_google(text), public.borrar_conexion_google(),
  public.guardar_calendario_google(text, uuid), public.preparar_invitacion(uuid), public.anotar_invitacion(uuid, boolean) to authenticated;

-- Igual que antes, con la invitación.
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
        'cita', case when q.cita_estado is not null then jsonb_build_object('fecha', q.cita_fecha, 'hora', to_char(q.cita_hora, 'HH24:MI'), 'estado', q.cita_estado,
          'invitada', exists (select 1 from public.invitaciones i where i.consulta_id = q.id and i.enviada)) end) order by q.recibida_en desc)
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


-- Horas, gastos y minutas. Los importes los calcula la base de datos, nunca el navegador.
-- Una minuta es una proforma: no sustituye a la factura legal.

-- Primer permiso por rol: las cuentas del despacho las llevan socios y administrativos.
create function private.gestiona() returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce((select rol in ('socio', 'administrativo') from public.perfiles where id = (select auth.uid())), false) $$;
revoke all on function private.gestiona() from public;
grant execute on function private.gestiona() to authenticated;

create table private.contadores_minutas (
  despacho_id uuid not null references public.despachos (id),
  anio int not null,
  ultimo int not null,
  primary key (despacho_id, anio)
);

create table public.minutas (
  id uuid primary key default gen_random_uuid(),
  despacho_id uuid not null references public.despachos (id),
  expediente_id uuid not null,
  numero text not null,
  fecha date not null,
  -- Copia de lo que se emitió: no cambia aunque después se edite la ficha.
  cliente text not null,
  nif text,
  lineas jsonb not null,
  base numeric(14, 2) not null,
  iva numeric(5, 2) not null check (iva between 0 and 100),
  cuota_iva numeric(14, 2) not null,
  irpf numeric(5, 2) not null check (irpf between 0 and 100),
  cuota_irpf numeric(14, 2) not null,
  suplidos numeric(14, 2) not null,
  total numeric(14, 2) not null,
  estado text not null default 'emitida' check (estado in ('emitida', 'cobrada', 'anulada')),
  cobrada_el date,
  autor uuid references public.perfiles (id) on delete set null,
  creada_en timestamptz not null default now(),
  unique (despacho_id, id),
  unique (despacho_id, numero),
  check ((estado = 'cobrada') = (cobrada_el is not null)),
  foreign key (despacho_id, expediente_id) references public.expedientes (despacho_id, id)
);
create index on public.minutas (despacho_id, expediente_id);

create table public.horas (
  id uuid primary key default gen_random_uuid(),
  despacho_id uuid not null default private.mi_despacho(),
  expediente_id uuid not null,
  usuario_id uuid default auth.uid() references public.perfiles (id) on delete set null,
  fecha date not null,
  minutos int not null check (minutos between 1 and 1440),
  concepto text not null check (length(trim(concepto)) between 1 and 300),
  precio numeric(8, 2) not null check (precio >= 0),
  facturable boolean not null default true,
  minuta_id uuid,
  creada_en timestamptz not null default now(),
  foreign key (despacho_id, expediente_id) references public.expedientes (despacho_id, id),
  foreign key (despacho_id, minuta_id) references public.minutas (despacho_id, id)
);
create index on public.horas (despacho_id, expediente_id);
create index on public.horas (despacho_id, minuta_id);

create table public.gastos (
  id uuid primary key default gen_random_uuid(),
  despacho_id uuid not null default private.mi_despacho(),
  expediente_id uuid not null,
  usuario_id uuid default auth.uid() references public.perfiles (id) on delete set null,
  fecha date not null,
  concepto text not null check (length(trim(concepto)) between 1 and 300),
  importe numeric(12, 2) not null check (importe > 0),
  -- Pagado en nombre del cliente: se le pide sin IVA. El resto es un coste del despacho.
  suplido boolean not null,
  minuta_id uuid,
  creado_en timestamptz not null default now(),
  foreign key (despacho_id, expediente_id) references public.expedientes (despacho_id, id),
  foreign key (despacho_id, minuta_id) references public.minutas (despacho_id, id)
);
create index on public.gastos (despacho_id, expediente_id);
create index on public.gastos (despacho_id, minuta_id);

revoke all on public.minutas, public.horas, public.gastos from public, anon, authenticated;
-- Ni el autor ni la minuta se pueden elegir. No se editan: se borran y se vuelven a anotar.
grant select, delete on public.horas, public.gastos to authenticated;
grant insert (id, expediente_id, fecha, minutos, concepto, precio, facturable) on public.horas to authenticated;
grant insert (id, expediente_id, fecha, concepto, importe, suplido) on public.gastos to authenticated;
grant select on public.minutas to authenticated;

alter table public.minutas enable row level security;
alter table public.horas enable row level security;
alter table public.gastos enable row level security;

create policy "Ver las minutas si llevo las cuentas" on public.minutas for select to authenticated
  using (despacho_id = (select private.mi_despacho()) and (select private.gestiona()));
do $$
declare t text;
begin
  foreach t in array array['horas', 'gastos'] loop
    execute format('create policy "Ver lo mío, o todo si llevo las cuentas" on public.%I for select to authenticated using (despacho_id = (select private.mi_despacho()) and (usuario_id = (select auth.uid()) or (select private.gestiona())))', t);
    execute format('create policy "Anotar en mi despacho" on public.%I for insert to authenticated with check (despacho_id = (select private.mi_despacho()) and usuario_id = (select auth.uid()))', t);
    execute format('create policy "Borrar lo que no está en una minuta" on public.%I for delete to authenticated using (despacho_id = (select private.mi_despacho()) and minuta_id is null and (usuario_id = (select auth.uid()) or (select private.gestiona())))', t);
  end loop;
end $$;

-- Con los permisos de quien llama: RLS decide qué horas y minutas ve cada persona.
create function public.cargar_economia() returns jsonb
language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object(
    'gestiona', private.gestiona(),
    'horas', coalesce((select jsonb_agg(jsonb_build_object('id', h.id, 'expediente', h.expediente_id, 'fecha', h.fecha, 'minutos', h.minutos, 'concepto', h.concepto,
        'precio', h.precio, 'facturable', h.facturable, 'autor', p.nombre, 'minuta', h.minuta_id) order by h.fecha desc, h.creada_en desc, h.id)
      from public.horas h left join public.perfiles p on p.id = h.usuario_id), '[]'),
    'gastos', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'expediente', g.expediente_id, 'fecha', g.fecha, 'concepto', g.concepto,
        'importe', g.importe, 'suplido', g.suplido, 'autor', p.nombre, 'minuta', g.minuta_id) order by g.fecha desc, g.creado_en desc, g.id)
      from public.gastos g left join public.perfiles p on p.id = g.usuario_id), '[]'),
    'minutas', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'expediente', m.expediente_id, 'numero', m.numero, 'fecha', m.fecha, 'cliente', m.cliente, 'nif', m.nif,
        'lineas', m.lineas, 'base', m.base, 'iva', m.iva, 'cuotaIva', m.cuota_iva, 'irpf', m.irpf, 'cuotaIrpf', m.cuota_irpf, 'suplidos', m.suplidos,
        'total', m.total, 'estado', m.estado, 'cobradaEl', m.cobrada_el, 'autor', p.nombre) order by m.creada_en desc, m.numero desc)
      from public.minutas m left join public.perfiles p on p.id = m.autor), '[]'))
$$;

-- Reúne todo lo pendiente de un expediente. `visto` es el total que la persona ha aprobado en pantalla: si ya no coincide, no se emite.
create function public.emitir_minuta(expediente uuid, iva numeric, irpf numeric, visto numeric) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  d uuid := private.mi_despacho();
  nueva uuid := gen_random_uuid();
  a int; n int;
  lineas jsonb; v_base numeric; v_suplidos numeric; v_iva numeric; v_irpf numeric; v_total numeric;
begin
  if d is null or not private.gestiona() then
    raise exception 'Solo un socio o administrativo puede emitir minutas' using errcode = '42501';
  end if;
  if iva is null or irpf is null or iva not between 0 and 100 or irpf not between 0 and 100 then
    raise exception 'Porcentaje no válido' using errcode = '22023';
  end if;
  -- Dos personas a la vez: la segunda espera y ya no encuentra nada pendiente.
  perform 1 from public.expedientes e where e.id = expediente and e.despacho_id = d for update;
  if not found then
    raise exception 'El expediente no existe' using errcode = 'LX404';
  end if;
  perform 1 from public.horas h where h.expediente_id = expediente and h.despacho_id = d and h.minuta_id is null for update;
  perform 1 from public.gastos g where g.expediente_id = expediente and g.despacho_id = d and g.minuta_id is null for update;

  -- trim_scale: 45.00 y 45 son el mismo importe, pero una copia en JSON solo conserva el segundo.
  with l as (
    select 'hora' as tipo, h.fecha, h.concepto, h.minutos, h.precio, round(h.minutos * h.precio / 60, 2) as importe, h.creada_en as cuando
      from public.horas h where h.expediente_id = expediente and h.despacho_id = d and h.minuta_id is null and h.facturable
    union all
    select 'suplido', g.fecha, g.concepto, null, null, g.importe, g.creado_en
      from public.gastos g where g.expediente_id = expediente and g.despacho_id = d and g.minuta_id is null and g.suplido
  )
  select jsonb_agg(jsonb_build_object('tipo', l.tipo, 'fecha', l.fecha, 'concepto', l.concepto, 'minutos', l.minutos, 'precio', trim_scale(l.precio), 'importe', trim_scale(l.importe)) order by l.tipo, l.fecha, l.cuando),
    coalesce(sum(l.importe) filter (where l.tipo = 'hora'), 0), coalesce(sum(l.importe) filter (where l.tipo = 'suplido'), 0)
    into lineas, v_base, v_suplidos from l;
  v_iva := round(v_base * iva / 100, 2);
  v_irpf := round(v_base * irpf / 100, 2);
  v_total := v_base + v_iva - v_irpf + v_suplidos;
  if lineas is null or v_total is distinct from visto then
    raise exception 'Lo pendiente ha cambiado' using errcode = 'LX409';
  end if;

  a := extract(year from private.hoy(d));
  insert into private.contadores_minutas as c (despacho_id, anio, ultimo) values (d, a, 1)
  on conflict (despacho_id, anio) do update set ultimo = c.ultimo + 1 returning ultimo into n;
  insert into public.minutas (id, despacho_id, expediente_id, numero, fecha, cliente, nif, lineas, base, iva, cuota_iva, irpf, cuota_irpf, suplidos, total, autor)
  select nueva, d, e.id, 'M-' || a || '/' || lpad(n::text, 4, '0'), private.hoy(d), c.nombre, c.nif, lineas, v_base, emitir_minuta.iva, v_iva, emitir_minuta.irpf, v_irpf, v_suplidos, v_total, (select auth.uid())
  from public.expedientes e join public.clientes c on c.id = e.cliente_id where e.id = expediente;
  update public.horas h set minuta_id = nueva where h.expediente_id = expediente and h.despacho_id = d and h.minuta_id is null and h.facturable;
  update public.gastos g set minuta_id = nueva where g.expediente_id = expediente and g.despacho_id = d and g.minuta_id is null and g.suplido;
  return nueva;
end $$;

-- Cobrar, corregir un cobro marcado por error o anular. Anular es definitivo y devuelve las horas y los suplidos a pendientes.
create function public.cambiar_minuta(minuta uuid, nuevo text) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  d uuid := private.mi_despacho();
begin
  if d is null or not private.gestiona() then
    raise exception 'Solo un socio o administrativo puede cambiar minutas' using errcode = '42501';
  end if;
  update public.minutas m set estado = nuevo, cobrada_el = case when nuevo = 'cobrada' then private.hoy(d) end
    where m.id = minuta and m.despacho_id = d
      and ((m.estado = 'emitida' and nuevo in ('cobrada', 'anulada')) or (m.estado = 'cobrada' and nuevo = 'emitida'));
  if not found then
    raise exception 'La minuta ha cambiado' using errcode = 'LX409';
  end if;
  if nuevo = 'anulada' then
    update public.horas h set minuta_id = null where h.minuta_id = minuta and h.despacho_id = d;
    update public.gastos g set minuta_id = null where g.minuta_id = minuta and g.despacho_id = d;
  end if;
end $$;

-- Quién anotó cada línea de la cronología. Se guardaba desde el principio, pero no se enseñaba.
create function public.autoria(expediente uuid) returns jsonb
language sql stable security invoker set search_path = ''
as $$
  select coalesce(jsonb_object_agg(a.id, p.nombre), '{}')
  from public.actuaciones a join public.perfiles p on p.id = a.autor where a.expediente_id = expediente
$$;

revoke all on function public.cargar_economia(), public.emitir_minuta(uuid, numeric, numeric, numeric), public.cambiar_minuta(uuid, text), public.autoria(uuid) from public, anon, authenticated;
grant execute on function public.cargar_economia(), public.emitir_minuta(uuid, numeric, numeric, numeric), public.cambiar_minuta(uuid, text), public.autoria(uuid) to authenticated;


-- Recepción con IA: lee el relato de la web pública y propone. Es la única IA que puede usar alguien sin cuenta.
-- Tiene su propio registro y su propio límite: un abuso desde la web no deja sin IA al despacho.
-- Aquí no se guarda nada de lo que escribe esa persona, solo el gasto.
create table public.recepciones (
  id uuid primary key default gen_random_uuid(),
  despacho_id uuid not null references public.despachos,
  iniciada_en timestamptz not null default now(),
  -- Vacío si no llegó a terminar.
  terminada_en timestamptz,
  modelo text check (length(modelo) <= 80),
  tokens_entrada int,
  tokens_salida int
);
create index on public.recepciones (despacho_id, iniciada_en);
revoke all on public.recepciones from anon, authenticated;
grant select on public.recepciones to authenticated;
alter table public.recepciones enable row level security;
create policy "Ver las de mi despacho" on public.recepciones for select to authenticated
  using (despacho_id = (select private.mi_despacho()));

-- Se pide antes de gastar. Al agotarse, la web sigue con el guion de siempre.
create function public.iniciar_recepcion() returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  d uuid := (select id from public.despachos where recibe_consultas);
  nueva uuid;
begin
  if d is null then
    raise exception 'No se admiten consultas';
  end if;
  perform pg_advisory_xact_lock(hashtext('recepciones' || d));
  if (select count(*) from public.recepciones r where r.despacho_id = d and r.iniciada_en > now() - interval '1 hour') >= 30
    or (select count(*) from public.recepciones r where r.despacho_id = d and r.iniciada_en > now() - interval '1 day') >= 150 then
    raise exception 'Demasiados usos de la IA' using errcode = 'LX429';
  end if;
  insert into public.recepciones (despacho_id) values (d) returning id into nueva;
  return nueva;
end $$;

-- Solo anota el gasto, una vez y a quien conoce el identificador.
create function public.cerrar_recepcion(uso uuid, modelo text, entrada int, salida int) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update public.recepciones r set terminada_en = now(), modelo = cerrar_recepcion.modelo, tokens_entrada = entrada, tokens_salida = salida
    where r.id = uso and r.terminada_en is null and r.iniciada_en > now() - interval '10 minutes';
  if not found then
    raise exception 'La recepción no está abierta' using errcode = 'LX409';
  end if;
end $$;

revoke all on function public.iniciar_recepcion(), public.cerrar_recepcion(uuid, text, int, int) from public, anon, authenticated;
-- La función del servidor llama siempre sin la sesión de nadie.
grant execute on function public.iniciar_recepcion(), public.cerrar_recepcion(uuid, text, int, int) to anon;


-- Datos ficticios. El usuario se crea antes en Authentication, nunca aquí.
do $$
begin
  if (select count(*) from auth.users) <> 1 then
    raise exception 'Crea primero un único usuario en Authentication > Users y vuelve a ejecutar este archivo';
  end if;
end $$;
insert into public.despachos (id, nombre, fecha_simulada, recibe_consultas) values ('9f8e8106-23d4-53ee-85a2-7940d431f309', 'Montalbán Rueda, abogados', '2027-02-08', true);
insert into public.perfiles (id, despacho_id, nombre, rol) select id, '9f8e8106-23d4-53ee-85a2-7940d431f309', 'Clara Montalbán', 'socio' from auth.users;
-- Se cargan en nombre de ese usuario y con las mismas funciones que usa la aplicación.
select set_config('request.jwt.claim.sub', id::text, true), set_config('request.jwt.claims', json_build_object('sub', id)::text, true) from auth.users;
select public.guardar_cliente('{"id":"34fd0ed8-adfb-5a7b-8822-93f4b0d9d1e3","tipo":"empresa","nombre":"Talleres Norte Vega, S.L.","nif":"B00000001","contacto":"Marta Vega","email":"marta.vega@example.com","telefono":"600 000 101","notas":""}'::jsonb);
select public.guardar_cliente('{"id":"25d92aa0-8712-567d-84df-17955789099f","tipo":"persona","nombre":"Lucía Ferrer Montes","nif":"00000002X","contacto":"Lucía Ferrer","email":"lucia.ferrer@example.com","telefono":"600 000 102","notas":""}'::jsonb);
select public.guardar_cliente('{"id":"7d357962-8e6c-5240-87dd-037e2250e8dc","tipo":"persona","nombre":"Andrés Ibarra Soler","nif":"00000003X","contacto":"Andrés Ibarra","email":"andres.ibarra@example.com","telefono":"600 000 103","notas":""}'::jsonb);
select public.guardar_cliente('{"id":"39ea445a-1476-51a6-8a6a-7e6fd5e63534","tipo":"empresa","nombre":"Inmobiliaria Puerta Sur, S.L.","nif":"B00000004","contacto":"Óscar Llanos","email":"oscar.llanos@example.com","telefono":"600 000 104","notas":""}'::jsonb);
select public.guardar_expediente('{"id":"34e6e027-e2cd-5a44-84e6-a414fcc2e0ae","referencia":"2026/0012","version":0,"titulo":"Reclamación contractual","cliente":{"id":"34fd0ed8-adfb-5a7b-8822-93f4b0d9d1e3"},"materia":"Civil","fase":"Primera instancia","estado":"abierto","responsable":"Clara Montalbán","ficha":{"cuantia":"48200.00","organo":"Tribunal de Instancia de Villaclara del Río, Sección Civil, Plaza n.º 2","contrario":"Suministros Arcón, S.L.","procurador":null,"fechaLimite":"2027-02-12"},"asuntoVencimiento":"Aportar documentación bancaria","requeridos":[{"id":"a0c18cd5-4c36-5b9f-87ba-4d96bd4a1a50","nombre":"Certificados bancarios de 2025","recibido":false,"solicitadoEl":null},{"id":"b57c6e05-d778-5d8e-8640-133c49218ce8","nombre":"Contrato de suministro","recibido":true,"solicitadoEl":"2026-10-02"},{"id":"2a6fca50-2e5e-5f2a-8558-1f059e19ca7f","nombre":"Facturas impagadas","recibido":true,"solicitadoEl":"2026-10-02"}],"documentos":[{"id":"c1d81b38-127e-560a-89b5-a44837512d50","titulo":"Diligencia de ordenación","tipo":"Notificación judicial","fecha":"2027-01-29","ruta":null,"mime":null,"tamano":null,"paginas":[["TRIBUNAL DE INSTANCIA DE VILLACLARA DEL RÍO","Sección Civil, Plaza n.º 2","Procedimiento ordinario 118/2026","DILIGENCIA DE ORDENACIÓN","En Villaclara del Río, a 29 de enero de 2027.","El anterior escrito, presentado por la representación de Talleres Norte Vega, S.L., únase a los autos de su razón.","Se requiere a la parte actora para que aporte los certificados bancarios acreditativos de los pagos realizados durante el ejercicio 2025, mencionados en su escrito y no acompañados al mismo.","Dicha documentación deberá presentarse en el plazo de diez días, que finaliza el 12 de febrero de 2027."],["Se hace constar que el procedimiento se sigue contra Suministros Arcón, S.L., en reclamación de cantidad.","La cuantía del procedimiento queda fijada en 42.800,00 euros, conforme al decreto de admisión de la demanda.","Notifíquese esta resolución a las partes, haciéndoles saber que contra la misma cabe recurso de reposición.","Así lo acuerdo y firmo. Letrado de la Administración de Justicia."]],"extracciones":[{"id":"8b905590-1255-5bca-8715-ac3bcaefff1d","campo":"cuantia","valor":"42800.00","cita":"queda fijada en 42.800,00 euros","estado":"pendiente"},{"id":"73a5f63b-c757-54ce-8d19-fb8fd600bb10","campo":"fechaLimite","valor":"2027-02-12","cita":"finaliza el 12 de febrero de 2027","estado":"pendiente"},{"id":"19ff8dce-850b-5f8f-83be-a809d4c2ea94","campo":"tarea","valor":"Aportar certificados bancarios de 2025","cita":"aporte los certificados bancarios acreditativos de los pagos realizados durante el ejercicio 2025","estado":"pendiente"},{"id":"288556c1-e701-5893-88a9-e27f15df2ebe","campo":"contrario","valor":"Suministros Arcón, S.L.","cita":"se sigue contra Suministros Arcón, S.L.","estado":"pendiente"},{"id":"713a57d5-ff07-5a27-89cc-1e36eb7b81ce","campo":"procurador","valor":"Elena Robledo","cita":"representada por la procuradora Elena Robledo","estado":"pendiente"}]},{"id":"0b5060a5-d5dd-5abb-8f45-406b3d38856d","titulo":"Demanda","tipo":"Escrito","fecha":"2026-11-16","paginas":[],"extracciones":[],"ruta":null,"mime":null,"tamano":null},{"id":"ead8d004-b937-5e4f-84a3-d3c81276b644","titulo":"Contrato de suministro","tipo":"Contrato","fecha":"2026-10-06","paginas":[],"extracciones":[],"ruta":null,"mime":null,"tamano":null}],"tareas":[{"id":"dcd8068c-63da-5a62-8189-4b79883975a1","titulo":"Preparar escrito de aportación","vence":"2027-02-11","hecha":false}],"actuaciones":[{"id":"781b854b-ded7-5cef-8e9a-83d3cf5d203b","fecha":"2027-01-29","texto":"Notificación recibida: diligencia de ordenación"},{"id":"51ed80ca-ef53-5940-8b23-921dbfe2626a","fecha":"2026-12-03","texto":"Demanda admitida a trámite"},{"id":"2baf7296-b39a-5d4c-8642-576a27c065f9","fecha":"2026-11-16","texto":"Demanda presentada"},{"id":"41200558-f122-5f98-8117-cce0c12feaa7","fecha":"2026-10-06","texto":"El cliente entrega contrato y facturas"}],"borrador":{"asunto":"Documentación necesaria para su expediente 2026/0012","texto":"Estimada Marta:\n\nEl tribunal nos ha pedido los certificados bancarios que acreditan los pagos realizados durante 2025. Debemos presentarlos, como máximo, el viernes 12 de febrero.\n\n¿Podría enviárnoslos antes del miércoles 10? Su banco puede emitirlos desde la oficina o la banca electrónica.\n\nSi tiene alguna dificultad para conseguirlos, avísenos cuanto antes.\n\nUn saludo,\nClara Montalbán","aprobado":false}}'::jsonb);
update public.expedientes set referencia = '2026/0012' where id = '34e6e027-e2cd-5a44-84e6-a414fcc2e0ae';
select public.guardar_expediente('{"id":"d3457efc-2577-5c81-8bdd-2cdfe26e337e","referencia":"2026/0031","version":0,"titulo":"Impugnación de despido","cliente":{"id":"25d92aa0-8712-567d-84df-17955789099f"},"materia":"Laboral","fase":"Conciliación","estado":"abierto","responsable":"Clara Montalbán","ficha":{"cuantia":"18640.00","organo":null,"contrario":"Hostelería Bahía Alta, S.A.","procurador":null,"fechaLimite":null},"asuntoVencimiento":null,"requeridos":[{"id":"43962429-ca29-54ab-8c91-da58c7680db6","nombre":"Últimas doce nóminas","recibido":false,"solicitadoEl":"2027-01-25"}],"documentos":[{"id":"20c23103-6e43-5234-8976-0f76788f2d07","titulo":"Carta de despido","tipo":"Comunicación","fecha":"2027-01-18","paginas":[],"extracciones":[],"ruta":null,"mime":null,"tamano":null}],"tareas":[{"id":"2d7ea26d-cc40-5d8c-80ec-6d1ad6df216b","titulo":"Calcular la indemnización","vence":"2027-02-04","hecha":false}],"actuaciones":[{"id":"c29ed0bf-990e-5892-88bc-1be52a85058e","fecha":"2027-01-25","texto":"Nóminas solicitadas a la clienta"},{"id":"70ce8609-1358-5788-8d29-cb1d4d7b8c99","fecha":"2027-01-20","texto":"Primera reunión con la clienta"}],"borrador":null}'::jsonb);
update public.expedientes set referencia = '2026/0031' where id = 'd3457efc-2577-5c81-8bdd-2cdfe26e337e';
select public.guardar_expediente('{"id":"4ec66e92-1292-55d5-8c73-c2f35eb8fcb1","referencia":"2025/0147","version":0,"titulo":"Partición de herencia","cliente":{"id":"7d357962-8e6c-5240-87dd-037e2250e8dc"},"materia":"Sucesiones","fase":"Negociación","estado":"abierto","responsable":"Tomás Rueda","ficha":{"cuantia":"312000.00","organo":null,"contrario":null,"procurador":null,"fechaLimite":null},"asuntoVencimiento":null,"requeridos":[],"documentos":[{"id":"062abafe-e4f5-58c9-819b-eb218fcbc57e","titulo":"Inventario de bienes","tipo":"Informe","fecha":"2026-12-14","paginas":[],"extracciones":[],"ruta":null,"mime":null,"tamano":null}],"tareas":[],"actuaciones":[{"id":"6d25d81b-d6ba-574e-8332-1f1bbeecf326","fecha":"2026-12-22","texto":"Propuesta de reparto enviada a los coherederos"},{"id":"6109437e-9fa6-51a7-89f1-09befe8c570d","fecha":"2026-12-14","texto":"Inventario de bienes terminado"}],"borrador":null}'::jsonb);
update public.expedientes set referencia = '2025/0147' where id = '4ec66e92-1292-55d5-8c73-c2f35eb8fcb1';
select public.guardar_expediente('{"id":"47abed02-e80c-5c28-8d7e-4749f7b1882c","referencia":"2026/0044","version":0,"titulo":"Contrato de arrendamiento","cliente":{"id":"39ea445a-1476-51a6-8a6a-7e6fd5e63534"},"materia":"Civil","fase":"Redacción","estado":"abierto","responsable":"Tomás Rueda","ficha":{"cuantia":null,"organo":null,"contrario":null,"procurador":null,"fechaLimite":"2027-03-05"},"asuntoVencimiento":"Firma del contrato","requeridos":[{"id":"74c99777-ae0b-5917-8c7a-a69d28974470","nombre":"Nota simple","recibido":true,"solicitadoEl":"2027-01-14"}],"documentos":[],"tareas":[{"id":"88d87320-b318-5dc3-8acf-e37737a184c8","titulo":"Revisar cláusula de fianza","vence":"2027-02-19","hecha":false}],"actuaciones":[{"id":"c6b11a78-4af7-587e-88b6-65d1cb32d11d","fecha":"2027-02-03","texto":"Segundo borrador enviado al cliente"}],"borrador":null}'::jsonb);
update public.expedientes set referencia = '2026/0044' where id = '47abed02-e80c-5c28-8d7e-4749f7b1882c';
insert into public.horas (id, expediente_id, fecha, minutos, concepto, precio, facturable) values ('d9737d25-af05-5be6-8dcd-dce2cc8bd5fa', '4ec66e92-1292-55d5-8c73-c2f35eb8fcb1', '2026-12-10', 240, 'Inventario de bienes', 95, true);
insert into public.horas (id, expediente_id, fecha, minutos, concepto, precio, facturable) values ('43ccf99e-6838-5ff4-8516-af2c9048f293', '4ec66e92-1292-55d5-8c73-c2f35eb8fcb1', '2026-12-21', 120, 'Propuesta de reparto', 95, true);
insert into public.gastos (id, expediente_id, fecha, concepto, importe, suplido) values ('bf47550d-016a-5817-8fa5-ad6f34974c94', '4ec66e92-1292-55d5-8c73-c2f35eb8fcb1', '2026-12-11', 'Notas simples del registro', 27.3, true);
select public.emitir_minuta('4ec66e92-1292-55d5-8c73-c2f35eb8fcb1', 21, 0, 717.00);
insert into public.horas (id, expediente_id, fecha, minutos, concepto, precio, facturable) values ('9142ea55-1dbb-51a3-8076-4a32f5f68d87', '34e6e027-e2cd-5a44-84e6-a414fcc2e0ae', '2026-11-12', 330, 'Redacción de la demanda', 90, true);
insert into public.horas (id, expediente_id, fecha, minutos, concepto, precio, facturable) values ('4bd513cb-801c-5581-8181-77bf61f89986', '34e6e027-e2cd-5a44-84e6-a414fcc2e0ae', '2027-01-29', 30, 'Estudio de la diligencia de ordenación', 90, true);
insert into public.horas (id, expediente_id, fecha, minutos, concepto, precio, facturable) values ('c706490f-3ea2-5220-84bc-7e771fdfeb6e', 'd3457efc-2577-5c81-8bdd-2cdfe26e337e', '2027-01-20', 60, 'Primera reunión', 90, false);
insert into public.gastos (id, expediente_id, fecha, concepto, importe, suplido) values ('951329db-03e5-556b-8805-13b52b4ae64a', '34e6e027-e2cd-5a44-84e6-a414fcc2e0ae', '2026-11-13', 'Mensajería', 14.8, false);
insert into private.contadores values ('9f8e8106-23d4-53ee-85a2-7940d431f309', 2025, 147), ('9f8e8106-23d4-53ee-85a2-7940d431f309', 2026, 44), ('9f8e8106-23d4-53ee-85a2-7940d431f309', 2027, 0)
on conflict (despacho_id, anio) do update set ultimo = excluded.ultimo;
insert into public.consultas (id, despacho_id, fecha, asunto, respuestas, relato, tiene, nombre, email) values
('5bb45a2c-58b8-5215-8f86-3b936d7dd49f', '9f8e8106-23d4-53ee-85a2-7940d431f309', '2027-02-07', 'denuncia', '{"peligro":"No","hecho":"Una estafa o un engaño","cuando":"En los últimos días","autor":"Lo sospecho","denunciado":"Todavía no"}'::jsonb, 'Pagué 1.850 euros por el alquiler de un piso que vi en internet. Cuando fui a recoger las llaves, el piso no estaba en alquiler y el anunciante dejó de responder.', array['mensajes', 'pagos'], 'Nerea Costa Lling', 'nerea.costa@example.com');


commit;

-- Si todo ha ido bien, Supabase muestra esta fila.
select 'Instalación completa' as resultado, (select count(*) from public.expedientes) as expedientes;
