-- Comprueba en el proyecto real que dos despachos no se ven. No deja rastro:
-- crea un segundo despacho ficticio y termina SIEMPRE con un error a propósito, que lo deshace todo.
-- Resultado correcto: el mensaje empieza por «AISLAMIENTO CORRECTO».
do $$
declare
  ua uuid; da uuid; ca uuid;
  ub uuid := gen_random_uuid();
  db uuid := gen_random_uuid();
  cb uuid := gen_random_uuid();
  t text; n int; fallos text := ''; hechas int := 0;
begin
  select p.id, p.despacho_id into ua, da from public.perfiles p limit 1;
  select c.id into ca from public.clientes c where c.despacho_id = da limit 1;
  if ca is null then raise exception 'Hace falta un despacho con al menos un cliente'; end if;

  insert into auth.users (id) values (ub);
  insert into public.despachos (id, nombre) values (db, 'Despacho de prueba B');
  insert into public.perfiles (id, despacho_id, nombre) values (ub, db, 'Usuario de prueba B');

  -- Como usuario del despacho B.
  perform set_config('request.jwt.claim.sub', ub::text, true), set_config('request.jwt.claims', json_build_object('sub', ub, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into public.clientes (id, tipo, nombre) values (cb, 'persona', 'Cliente de prueba B');

  foreach t in array array['clientes', 'expedientes', 'actuaciones', 'tareas', 'documentos_requeridos', 'borradores', 'documentos', 'extracciones', 'consultas', 'lecturas', 'recepciones', 'invitaciones', 'horas', 'gastos', 'minutas', 'perfiles'] loop
    execute format('select count(*) from public.%I where despacho_id <> $1', t) into n using db;
    hechas := hechas + 1;
    if n > 0 then fallos := fallos || format(' B ve %s filas ajenas en %s;', n, t); end if;
  end loop;
  select count(*) into n from public.despachos where id <> db;
  hechas := hechas + 1;
  if n > 0 then fallos := fallos || ' B ve otros despachos;'; end if;
  select count(*) into n from storage.objects;
  hechas := hechas + 1;
  if n > 0 then fallos := fallos || ' B ve archivos ajenos;'; end if;

  update public.clientes set notas = 'intrusión' where id = ca;
  get diagnostics n = row_count;
  hechas := hechas + 1;
  if n > 0 then fallos := fallos || ' B edita un cliente de A;'; end if;

  hechas := hechas + 1;
  begin
    insert into public.clientes (despacho_id, tipo, nombre) values (da, 'persona', 'Intruso');
    fallos := fallos || ' B crea clientes en A;';
  exception when insufficient_privilege then null;
  end;

  hechas := hechas + 1;
  begin
    insert into public.expedientes (cliente_id, titulo, materia, fase, responsable) values (ca, 'Intruso', 'Civil', 'Estudio', 'X');
    fallos := fallos || ' B vincula un cliente de A;';
  exception when foreign_key_violation then null;
  end;

  hechas := hechas + 1;
  begin
    insert into storage.objects (bucket_id, name) values ('documentos', da || '/x/intruso.txt');
    fallos := fallos || ' B sube archivos a A;';
  exception when insufficient_privilege then null;
  end;

  -- Como usuario del despacho A: ve lo suyo y no lo de B.
  perform set_config('request.jwt.claim.sub', ua::text, true), set_config('request.jwt.claims', json_build_object('sub', ua, 'role', 'authenticated')::text, true);
  select count(*) into n from public.clientes where id = cb;
  hechas := hechas + 1;
  if n > 0 then fallos := fallos || ' A ve un cliente de B;'; end if;
  select count(*) into n from public.clientes where id = ca;
  hechas := hechas + 1;
  if n <> 1 then fallos := fallos || ' A no ve su propio cliente;'; end if;

  reset role;
  if fallos = '' then
    raise exception 'AISLAMIENTO CORRECTO: % comprobaciones. Todo se ha deshecho.', hechas;
  end if;
  raise exception 'AISLAMIENTO ROTO:% Todo se ha deshecho.', fallos;
end $$;
