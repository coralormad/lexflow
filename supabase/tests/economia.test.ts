import { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'
import { importeHora, pendiente, totales, type Economia } from '../../src/dominio/economia'

const migraciones = import.meta.glob<string>('../migrations/*.sql', { query: '?raw', import: 'default', eager: true })
const id = (x: string) => `00000000-0000-4000-8000-0000000000${x}`
const [A, B, SOCIA, ABOGADO, OTRA, BLAS] = ['0a', '0b', 'a1', 'a2', 'a3', 'b1'].map(id) as [string, string, string, string, string, string]
let db: PGlite
let expA = ''
let expB = ''

const como = (u: string | null, sql: string, v: unknown[] = []) =>
  db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [u ?? ''])
    await tx.exec(`set local role ${u ? 'authenticated' : 'anon'}`)
    return tx.query<Record<string, unknown>>(sql, v)
  })
const cargar = async (u: string) => (await como(u, 'select cargar_economia() as r')).rows[0]!.r as Economia
const hora = (u: string, e: string, minutos: number, precio: number, facturable = true) =>
  como(u, `insert into horas (expediente_id, fecha, minutos, concepto, precio, facturable) values ($1, '2027-02-01', $2, 'Estudio', $3, $4)`, [e, minutos, precio, facturable])
const gasto = (u: string, e: string, importe: number, suplido: boolean) =>
  como(u, `insert into gastos (expediente_id, fecha, concepto, importe, suplido) values ($1, '2027-02-01', 'Tasa', $2, $3)`, [e, importe, suplido])
const emitir = async (u: string, e: string, iva: number, irpf: number, visto: number) =>
  String((await como(u, 'select emitir_minuta($1, $2, $3, $4) as id', [e, iva, irpf, visto])).rows[0]!.id)

beforeAll(async () => {
  db = new PGlite()
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth; create schema storage; grant usage on schema auth, storage, public to anon, authenticated;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
    create function storage.foldername(name text) returns text[] language sql immutable as $$ select string_to_array(name, '/') $$;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;`)
  for (const f of Object.keys(migraciones).sort()) await db.exec(migraciones[f]!)
  await db.exec(`
    insert into auth.users values ('${SOCIA}'), ('${ABOGADO}'), ('${OTRA}'), ('${BLAS}');
    insert into despachos (id, nombre, fecha_simulada) values ('${A}', 'A', '2027-02-08'), ('${B}', 'B', '2027-02-08');
    insert into perfiles (id, despacho_id, nombre, rol) values ('${SOCIA}', '${A}', 'Socia', 'socio'), ('${ABOGADO}', '${A}', 'Abogado', 'abogado'), ('${OTRA}', '${A}', 'Otra', 'abogado'), ('${BLAS}', '${B}', 'Blas', 'socio');`)
  const crear = async (u: string) => {
    const c = (await como(u, `insert into clientes (tipo, nombre) values ('persona', 'Cliente') returning id`)).rows[0]!.id
    return String((await como(u, `insert into expedientes (cliente_id, titulo, materia, fase, responsable) values ($1, 'T', 'Civil', 'Estudio', 'X') returning id`, [c])).rows[0]!.id)
  }
  expA = await crear(SOCIA)
  expB = await crear(BLAS)
  await hora(BLAS, expB, 60, 100)
  await gasto(BLAS, expB, 5, true)
}, 30_000)

describe('Economía del despacho', () => {
  it('cada abogado ve lo suyo; la socia, todo; otro despacho, nada', async () => {
    await hora(ABOGADO, expA, 20, 100)
    await hora(OTRA, expA, 50, 77.77)
    await gasto(ABOGADO, expA, 12.5, true)
    expect((await cargar(ABOGADO)).horas.map((h) => h.autor)).toEqual(['Abogado'])
    expect((await cargar(OTRA)).gastos).toHaveLength(0)
    expect((await cargar(SOCIA)).horas).toHaveLength(2)
    expect((await cargar(BLAS)).horas).toHaveLength(1)
    await expect(como(null, 'select cargar_economia()')).rejects.toThrow(/permission denied/)
  })

  it('no se puede anotar en otro despacho, a nombre de otro ni dentro de una minuta', async () => {
    await expect(hora(SOCIA, expB, 10, 10)).rejects.toThrow(/foreign key/)
    await expect(como(ABOGADO, `insert into horas (expediente_id, usuario_id, fecha, minutos, concepto, precio) values ($1, $2, '2027-02-01', 1, 'x', 1)`, [expA, OTRA])).rejects.toThrow(/permission denied/)
    await expect(como(ABOGADO, 'update horas set precio = 0')).rejects.toThrow(/permission denied/)
    await expect(como(SOCIA, `update minutas set total = 0`)).rejects.toThrow(/permission denied/)
  })

  it('un abogado no emite ni ve minutas, y nadie emite las de otro despacho', async () => {
    await expect(emitir(ABOGADO, expA, 21, 0, 1)).rejects.toThrow(/Solo un socio/)
    await expect(emitir(BLAS, expA, 21, 0, 1)).rejects.toThrow(/no existe/)
  })

  it('emite exactamente lo que se vio en pantalla, una sola vez, y anular lo devuelve', async () => {
    await hora(SOCIA, expA, 30, 100, false)
    await gasto(SOCIA, expA, 40, false)
    const antes = await cargar(SOCIA)
    const p = pendiente(antes, expA)
    const { total } = totales(p.base, p.totalSuplidos, 21, 15)
    await expect(emitir(SOCIA, expA, 21, 15, total - 0.01)).rejects.toThrow(/ha cambiado/)
    const m = await emitir(SOCIA, expA, 21, 15, total)
    await expect(emitir(SOCIA, expA, 21, 15, total)).rejects.toThrow(/ha cambiado/)
    const ec = await cargar(SOCIA)
    expect(ec.minutas[0]).toMatchObject({ numero: 'M-2027/0001', total, estado: 'emitida', autor: 'Socia', suplidos: 12.5 })
    expect(ec.minutas[0]!.lineas).toHaveLength(3)
    expect(ec.minutas[0]!.lineas.filter((l) => l.tipo === 'hora').map((l) => l.importe).sort()).toEqual(p.horas.map(importeHora).sort())
    // Lo no facturable y el gasto propio se quedan fuera.
    expect(ec.horas.filter((h) => !h.minuta)).toHaveLength(1)
    expect((await cargar(ABOGADO)).minutas).toHaveLength(0)

    expect((await como(SOCIA, 'delete from horas where minuta_id is not null returning id')).rows).toHaveLength(0)
    await expect(como(ABOGADO, `select cambiar_minuta($1, 'cobrada')`, [m])).rejects.toThrow(/Solo un socio/)
    await expect(como(BLAS, `select cambiar_minuta($1, 'cobrada')`, [m])).rejects.toThrow(/ha cambiado/)
    await como(SOCIA, `select cambiar_minuta($1, 'cobrada')`, [m])
    expect((await cargar(SOCIA)).minutas[0]).toMatchObject({ estado: 'cobrada', cobradaEl: '2027-02-08' })
    await expect(como(SOCIA, `select cambiar_minuta($1, 'anulada')`, [m])).rejects.toThrow(/ha cambiado/)
    await como(SOCIA, `select cambiar_minuta($1, 'emitida')`, [m])
    await como(SOCIA, `select cambiar_minuta($1, 'anulada')`, [m])
    await expect(como(SOCIA, `select cambiar_minuta($1, 'emitida')`, [m])).rejects.toThrow(/ha cambiado/)
    expect(pendiente(await cargar(SOCIA), expA)).toMatchObject({ base: p.base, totalSuplidos: p.totalSuplidos })
    expect((await cargar(SOCIA)).horas).toHaveLength(3)
  })

  it('el total de pantalla y el de la base de datos coinciden con importes incómodos', async () => {
    for (const [minutos, precio, iva, irpf] of [[1, 0.3, 21, 15], [7, 99.99, 21, 7], [59, 123.45, 10, 15], [1439, 87.13, 21, 19], [30, 0.01, 21, 0]] as const) {
      await hora(BLAS, expB, minutos, precio)
      const p = pendiente(await cargar(BLAS), expB)
      await expect(emitir(BLAS, expB, iva, irpf, totales(p.base, p.totalSuplidos, iva, irpf).total)).resolves.toBeTruthy()
    }
  })

  it('cada persona borra lo suyo, y la autoría no sale del despacho', async () => {
    expect((await como(OTRA, 'delete from horas returning id')).rows).toHaveLength(1)
    await como(ABOGADO, `insert into actuaciones (expediente_id, fecha, texto) values ($1, '2027-02-01', 'x')`, [expA])
    const autoria = async (u: string) => Object.values((await como(u, 'select autoria($1) as r', [expA])).rows[0]!.r as object)
    expect(await autoria(SOCIA)).toEqual(['Abogado'])
    expect(await autoria(BLAS)).toEqual([])
  })
})
