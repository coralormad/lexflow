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
