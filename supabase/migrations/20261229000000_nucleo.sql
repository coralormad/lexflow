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
