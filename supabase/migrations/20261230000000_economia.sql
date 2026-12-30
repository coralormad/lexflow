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
