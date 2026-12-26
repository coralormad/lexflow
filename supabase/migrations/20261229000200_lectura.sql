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
