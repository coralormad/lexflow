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
