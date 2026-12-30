-- Copia de los datos en un único JSON. Solo lee. Cómo usarla: docs/MANTENIMIENTO.md.
-- No incluye contraseñas ni el contenido de los archivos subidos, solo su lista.
with t (orden, tabla, filas) as (
  select 1, 'auth.users', (select jsonb_agg(jsonb_build_object('id', id) order by id) from auth.users)
  union all select 2, 'public.despachos', (select jsonb_agg(to_jsonb(x) order by id) from public.despachos x)
  union all select 3, 'public.perfiles', (select jsonb_agg(to_jsonb(x) order by id) from public.perfiles x)
  union all select 4, 'public.clientes', (select jsonb_agg(to_jsonb(x) order by id) from public.clientes x)
  union all select 5, 'public.expedientes', (select jsonb_agg(to_jsonb(x) order by id) from public.expedientes x)
  union all select 6, 'public.actuaciones', (select jsonb_agg(to_jsonb(x) order by id) from public.actuaciones x)
  union all select 7, 'public.tareas', (select jsonb_agg(to_jsonb(x) order by id) from public.tareas x)
  union all select 8, 'public.documentos_requeridos', (select jsonb_agg(to_jsonb(x) order by id) from public.documentos_requeridos x)
  union all select 9, 'public.borradores', (select jsonb_agg(to_jsonb(x) order by expediente_id) from public.borradores x)
  union all select 10, 'public.documentos', (select jsonb_agg(to_jsonb(x) order by id) from public.documentos x)
  union all select 11, 'public.extracciones', (select jsonb_agg(to_jsonb(x) order by id) from public.extracciones x)
  union all select 12, 'public.lecturas', (select jsonb_agg(to_jsonb(x) order by id) from public.lecturas x)
  union all select 13, 'public.consultas', (select jsonb_agg(to_jsonb(x) order by id) from public.consultas x)
  union all select 14, 'private.contadores', (select jsonb_agg(to_jsonb(x) order by despacho_id, anio) from private.contadores x)
  union all select 15, 'private.contadores_minutas', (select jsonb_agg(to_jsonb(x) order by despacho_id, anio) from private.contadores_minutas x)
  union all select 16, 'public.minutas', (select jsonb_agg(to_jsonb(x) order by id) from public.minutas x)
  union all select 17, 'public.horas', (select jsonb_agg(to_jsonb(x) order by id) from public.horas x)
  union all select 18, 'public.gastos', (select jsonb_agg(to_jsonb(x) order by id) from public.gastos x)
  union all select 19, 'storage.objects', (select jsonb_agg(jsonb_build_object('name', name) order by name) from storage.objects where bucket_id = 'documentos')
)
select jsonb_agg(jsonb_build_object('tabla', tabla, 'n', jsonb_array_length(coalesce(filas, '[]')),
  'huella', md5(coalesce(filas, '[]')::text), 'filas', coalesce(filas, '[]')) order by orden) as copia
from t;
