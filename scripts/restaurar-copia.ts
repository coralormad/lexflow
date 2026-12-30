/**
 * Convierte una copia (JSON con las filas de cada tabla) en un SQL de restauración y lo ensaya en un Postgres embebido.
 * Uso: node scripts/restaurar-copia.ts copias/<fecha>.json (el resultado de supabase/copia.sql)
 * No se conecta a Supabase. El SQL exige una base vacía con las migraciones aplicadas y un único usuario.
 * Los archivos subidos no van en la copia: hay que descargarlos aparte.
 */
import { PGlite } from '@electric-sql/pglite'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'

interface Tabla { tabla: string; n: number; huella: string; filas: Record<string, unknown>[] }

const origen = process.argv[2]
if (!origen) throw new Error('Falta la ruta de la copia')
// SQL Editor exporta una lista con una fila, y la copia va en su columna.
const leido = JSON.parse(readFileSync(origen, 'utf8'))
const columna = leido[0]?.copia ?? leido
const copia: Tabla[] = typeof columna === 'string' ? JSON.parse(columna) : columna
const filas = (t: string) => copia.find((x) => x.tabla === t)!.filas
const usuario = String(filas('auth.users')[0]!.id)
const tablas = copia.map((t) => t.tabla).filter((t) => t !== 'auth.users' && t !== 'storage.objects')
const datos = JSON.stringify(Object.fromEntries(tablas.map((t) => [t, filas(t)])))
if (datos.includes('$copia$')) throw new Error('La copia contiene el separador $copia$')

const sql = `-- Restaura la copia ${origen}. Generado por scripts/restaurar-copia.ts.
do $restaurar$
declare
  copia jsonb := $copia$${datos}$copia$;
  usuario uuid;
  t text;
begin
  if (select count(*) from auth.users) <> 1 then raise exception 'Debe existir un único usuario en Authentication'; end if;
  if exists (select 1 from public.despachos) then raise exception 'La base de datos no está vacía'; end if;
  select id into usuario from auth.users;
  copia := replace(copia::text, '${usuario}', usuario::text)::jsonb;
  -- Las referencias ya existen: si se numeraran de nuevo, cambiarían.
  alter table public.expedientes disable trigger numerar;
  foreach t in array array[${tablas.map((t) => `'${t}'`).join(', ')}] loop
    execute format('insert into %s overriding system value select * from jsonb_populate_recordset(null::%s, $1)', t, t) using copia -> t;
  end loop;
  alter table public.expedientes enable trigger numerar;
  foreach t in array array['actuaciones', 'tareas', 'documentos_requeridos', 'documentos', 'extracciones'] loop
    execute format('select setval(pg_get_serial_sequence(%L, ''orden''), greatest(1, (select coalesce(max(orden), 0) from public.%I)))', 'public.' || t, t);
  end loop;
end $restaurar$;
`

const db = new PGlite()
const imitacion = readFileSync('supabase/tests/permisos.test.ts', 'utf8').match(/await nueva\.exec\(`([\s\S]*?)`\)/)![1]!
await db.exec(imitacion)
for (const f of readdirSync('supabase/migrations').sort()) await db.exec(readFileSync(`supabase/migrations/${f}`, 'utf8'))
await db.query('insert into auth.users values ($1)', [usuario])
await db.exec("set timezone = 'UTC'")
await db.exec(sql)

const ORDEN: Record<string, string> = { 'public.borradores': 'expediente_id', 'private.contadores': 'despacho_id, anio', 'private.contadores_minutas': 'despacho_id, anio' }
let iguales = true
for (const t of copia.filter((x) => tablas.includes(x.tabla))) {
  const { rows } = await db.query<{ n: number; h: string }>(
    `select count(*)::int n, md5(coalesce(jsonb_agg(to_jsonb(x) order by ${ORDEN[t.tabla] ?? 'id'}), '[]')::text) h from ${t.tabla} x`)
  const igual = rows[0]!.h === t.huella && rows[0]!.n === t.n
  iguales &&= igual
  console.log(igual ? 'igual   ' : 'DISTINTA', t.tabla, rows[0]!.n)
}
if (!iguales) throw new Error('La restauración no coincide con la copia')
const destino = origen.replace(/\.json$/, '-restaurar.sql')
writeFileSync(destino, sql)
console.log(`Restauración ensayada y correcta: ${destino}`)
