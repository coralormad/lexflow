import { PGlite } from '@electric-sql/pglite'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import funciones from '../migrations/20261229000100_funciones.sql?raw'
import nucleo from '../migrations/20261229000000_nucleo.sql?raw'
import lectura from '../migrations/20261229000200_lectura.sql?raw'
import citas from '../migrations/20261229000300_citas.sql?raw'
import google from '../migrations/20261229000400_google.sql?raw'
import correos from '../migrations/20261229000500_correos.sql?raw'
import puesta from '../migrations/20261229000600_puesta_al_dia.sql?raw'
import economia from '../migrations/20261230000000_economia.sql?raw'
import recepcion from '../migrations/20261230000100_recepcion.sql?raw'
import instalar from '../instalar.sql?raw'
import { CLIENTES, CONSULTAS, EXPEDIENTES } from '../../src/datos/demo'
import { anadirDocumento } from '../../src/dominio/archivos'
import { abrirExpediente } from '../../src/dominio/consulta'
import type { Hueco } from '../../src/dominio/cita'
import type { Datos } from '../../src/datos/servidor'
import type { Expediente } from '../../src/dominio/tipos'

/** Ejecuta las migraciones reales en un Postgres embebido, con dos despachos. */
const A = '00000000-0000-4000-8000-00000000000a'
const B = '00000000-0000-4000-8000-00000000000b'
const ANA = '00000000-0000-4000-8000-0000000000a1'
const BLAS = '00000000-0000-4000-8000-0000000000b1'
const SIN_PERFIL = '00000000-0000-4000-8000-0000000000c1'
const TABLAS = ['despachos', 'perfiles', 'clientes', 'expedientes', 'actuaciones', 'tareas', 'documentos_requeridos', 'borradores', 'documentos', 'extracciones', 'lecturas', 'recepciones', 'consultas', 'invitaciones', 'horas', 'gastos', 'minutas']

let db: PGlite
let clienteA = ''
let clienteB = ''
let expedienteB = ''

const como = (usuario: string | null, sql: string, valores: unknown[] = []) =>
  db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [usuario ?? ''])
    await tx.exec(`set local role ${usuario ? 'authenticated' : 'anon'}`)
    return (await tx.query<Record<string, unknown>>(sql, valores))
  })

const crearCliente = async (u: string, nombre: string) =>
  String((await como(u, `insert into clientes (tipo, nombre) values ('persona', $1) returning id`, [nombre])).rows[0]!.id)
const crearExpediente = async (u: string, cliente: string) =>
  (await como(u, `insert into expedientes (cliente_id, titulo, materia, fase, responsable) values ($1, 'T', 'Civil', 'Estudio', 'X') returning id, referencia`, [cliente])).rows[0]!

/** Imita lo que Supabase ya trae, incluidos sus permisos amplios por defecto. */
async function crear() {
  const nueva = new PGlite()
  await nueva.exec(`
    create role anon; create role authenticated;
    create schema auth; create schema storage; grant usage on schema auth, storage, public to anon, authenticated;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
    alter table storage.objects enable row level security; grant all on storage.objects to anon, authenticated;
    create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:cardinality(string_to_array(name, '/')) - 1] $$;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;
  `)
  return nueva
}

const guardarExp = async (u: string, e: Expediente, cliente: unknown = null, consulta: string | null = null) =>
  (await como(u, 'select guardar_expediente($1, $2, $3) as r', [e, cliente, consulta])).rows[0]!.r as { referencia: string; version: number }
const cargar = async (u: string) => (await como(u, 'select cargar_datos() as r')).rows[0]!.r as Datos

const crearLeible = async (u: string, expediente: string, despacho: string) =>
  String((await como(u, `insert into documentos (expediente_id, titulo, tipo, fecha, ruta, mime) values ($1, 'Auto', 'x', '2027-01-01', $2, 'application/pdf') returning id`, [expediente, `${despacho}/${expediente}/${crypto.randomUUID()}.pdf`])).rows[0]!.id)
const iniciar = async (u: string | null, documento: string) => (await como(u, 'select iniciar_lectura($1) as r', [documento])).rows[0]!.r as { lectura: string; ruta: string; cliente: string }
const terminar = (u: string, id: string, datos: unknown, paginas: unknown = [['Se fija en 10,00 euros']]) => como(u, `select guardar_lectura($1, $2, $3, 'm', 1, 1)`, [id, JSON.stringify(paginas), JSON.stringify(datos)])

beforeAll(async () => {
  db = await crear()
  await db.exec(nucleo)
  await db.exec(funciones)
  await db.exec(lectura)
  await db.exec(citas)
  await db.exec(google)
  await db.exec(correos)
  await db.exec(puesta)
  await db.exec(economia)
  await db.exec(recepcion)
  await db.exec(`
    insert into auth.users values ('${ANA}'), ('${BLAS}'), ('${SIN_PERFIL}');
    insert into despachos (id, nombre, fecha_simulada, recibe_consultas) values ('${A}', 'A', '2027-02-08', true), ('${B}', 'B', null, false);
    insert into perfiles (id, despacho_id, nombre) values ('${ANA}', '${A}', 'Ana'), ('${BLAS}', '${B}', 'Blas');
    update perfiles set rol = 'socio';
    insert into consultas (despacho_id, fecha, asunto, relato, nombre, email) values ('${A}', '2027-02-07', 'otro', 'x', 'x', 'x'), ('${B}', '2027-02-07', 'otro', 'x', 'x', 'x');
    insert into invitaciones (consulta_id, despacho_id, usuario_id) select id, despacho_id, '${BLAS}' from consultas where despacho_id = '${B}';
    insert into recepciones (despacho_id) values ('${B}');
  `)
  clienteA = await crearCliente(ANA, 'Cliente A')
  clienteB = await crearCliente(BLAS, 'Cliente B')
  await crearExpediente(ANA, clienteA)
  expedienteB = String((await crearExpediente(BLAS, clienteB)).id)
  await crearLeible(BLAS, expedienteB, B).then((d) => iniciar(BLAS, d))
  for (const [u, e] of [[BLAS, expedienteB]] as const) {
    await como(u, `insert into actuaciones (expediente_id, fecha, texto) values ($1, '2027-01-01', 'x')`, [e])
    await como(u, `insert into tareas (expediente_id, vence, titulo) values ($1, '2027-01-01', 'x')`, [e])
    await como(u, `insert into borradores (expediente_id, asunto, texto) values ($1, 'x', 'x')`, [e])
    const doc = (await como(u, `insert into documentos (expediente_id, titulo, tipo, fecha) values ($1, 'x', 'x', '2027-01-01') returning id`, [e])).rows[0]!.id
    await como(u, `insert into extracciones (documento_id, campo, valor, cita) values ($1, 'cuantia', '1', 'x')`, [doc])
    await como(u, `insert into horas (expediente_id, fecha, minutos, concepto, precio) values ($1, '2027-01-01', 60, 'x', 100)`, [e])
    await como(u, `insert into gastos (expediente_id, fecha, concepto, importe, suplido) values ($1, '2027-01-01', 'x', 1, false)`, [e])
    await como(u, 'select emitir_minuta($1, 21, 0, 121)', [e])
    await como(u, `insert into documentos_requeridos (expediente_id, nombre) values ($1, 'x')`, [e])
  }
}, 30_000)

describe('Permisos entre despachos', () => {
  it('todas las tablas públicas tienen RLS y están en esta prueba', async () => {
    const { rows } = await db.query<{ relname: string; relrowsecurity: boolean }>(`select relname, relrowsecurity from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'`)
    expect(rows.map((r) => r.relname).sort()).toEqual([...TABLAS].sort())
    expect(rows.every((r) => r.relrowsecurity)).toBe(true)
  })

  it.each(TABLAS)('%s: Ana no ve nada del despacho B', async (tabla) => {
    const columna = tabla === 'despachos' ? 'id' : 'despacho_id'
    const { rows } = await como(ANA, `select ${columna} as d from ${tabla}`)
    expect(rows.every((r) => r.d === A)).toBe(true)
    expect((await como(BLAS, `select 1 from ${tabla}`)).rows.length).toBeGreaterThan(0)
  })

  it.each(TABLAS)('%s: sin sesión no se puede leer', async (tabla) => {
    await expect(como(null, `select 1 from ${tabla}`)).rejects.toThrow(/permission denied/)
  })

  it('una cuenta sin despacho no ve ni crea nada', async () => {
    expect((await como(SIN_PERFIL, 'select 1 from clientes')).rows).toHaveLength(0)
    await expect(crearCliente(SIN_PERFIL, 'x')).rejects.toThrow()
  })

  it('no se puede editar, crear ni mover datos a otro despacho', async () => {
    expect((await como(ANA, `update clientes set nombre = 'robado' where id = $1 returning id`, [clienteB])).rows).toHaveLength(0)
    await expect(como(ANA, `insert into clientes (despacho_id, tipo, nombre) values ($1, 'persona', 'x')`, [B])).rejects.toThrow(/row-level security/)
    await expect(como(ANA, `update clientes set despacho_id = $1 where id = $2`, [B, clienteA])).rejects.toThrow(/row-level security/)
  })

  it('no se puede vincular un cliente ni un expediente de otro despacho', async () => {
    await expect(crearExpediente(ANA, clienteB)).rejects.toThrow(/foreign key/)
    await expect(como(ANA, `insert into tareas (expediente_id, titulo, vence) values ($1, 'x', '2027-01-01')`, [expedienteB])).rejects.toThrow(/foreign key/)
  })

  it('nadie cambia su rol, borra clientes ni reescribe la cronología', async () => {
    await expect(como(ANA, `update perfiles set rol = 'socio'`)).rejects.toThrow(/permission denied/)
    await expect(como(ANA, 'delete from clientes')).rejects.toThrow(/permission denied/)
    await expect(como(BLAS, `update actuaciones set texto = 'otro'`)).rejects.toThrow(/permission denied/)
    await expect(como(ANA, `update consultas set relato = 'otro'`)).rejects.toThrow(/permission denied/)
    await expect(como(ANA, 'select * from private.contadores')).rejects.toThrow(/permission denied/)
  })

  it('numera cada despacho por separado y sin saltos ni referencias elegidas', async () => {
    const segundo = await crearExpediente(ANA, clienteA)
    expect(segundo.referencia).toBe('2027/0002')
    await expect(como(ANA, `update expedientes set referencia = '1999/9999'`)).rejects.toThrow(/permission denied/)
    const { rows } = await como(ANA, `insert into expedientes (cliente_id, referencia, titulo, materia, fase, responsable) values ($1, '1999/9999', 'T', 'Civil', 'Estudio', 'X') returning referencia`, [clienteA])
    expect(rows[0]!.referencia).toMatch(/\/0003$/)
  })
})

describe('Archivos', () => {
  const subir = (u: string | null, ruta: string) => como(u, `insert into storage.objects (bucket_id, name) values ('documentos', $1)`, [ruta])
  it('cada despacho solo sube y ve en su carpeta', async () => {
    await subir(BLAS, `${B}/exp/a.pdf`)
    await expect(subir(ANA, `${B}/exp/b.pdf`)).rejects.toThrow(/row-level security/)
    await expect(subir(ANA, 'suelto.pdf')).rejects.toThrow(/row-level security/)
    await expect(subir(null, `${A}/exp/b.pdf`)).rejects.toThrow(/row-level security/)
    expect((await como(ANA, 'select 1 from storage.objects')).rows).toHaveLength(0)
  })
})

describe('Funciones', () => {
  it('quien no tiene cuenta puede enviar una consulta, pero no leer ni usar el resto', async () => {
    const enviar = (relato: string, respuestas: unknown = { peligro: { a: 1 } }) =>
      como(null, `select enviar_consulta('denuncia', $1, $2, '{mensajes}', 'Eva', 'eva@example.com')`, [respuestas, relato])
    await enviar('Me han estafado con un alquiler.')
    await expect(enviar('corto')).rejects.toThrow(/no válida/)
    await expect(enviar('Me han estafado con un alquiler.', [])).rejects.toThrow(/no válida/)
    await expect(como(null, 'select cargar_datos()')).rejects.toThrow(/permission denied/)
    await expect(como(null, `select guardar_cliente('{}')`)).rejects.toThrow(/permission denied/)
    const q = (await cargar(ANA)).consultas.find((c) => c.nombre === 'Eva')!
    expect(q.fecha).toBe('2027-02-08')
    expect(typeof q.respuestas.peligro).toBe('string')
    expect((await cargar(BLAS)).consultas.some((c) => c.nombre === 'Eva')).toBe(false)
  })

  it('aceptar una consulta crea cliente y expediente de una vez, y solo una vez', async () => {
    const q = (await cargar(ANA)).consultas.find((c) => c.nombre === 'Eva')!
    const cliente = { ...CLIENTES[0]!, id: crypto.randomUUID(), nif: '', nombre: 'Eva' }
    const e = abrirExpediente({ ...CONSULTAS[0]!, id: q.id }, cliente, '2027-02-08', 'x')
    const r = await guardarExp(ANA, e, cliente, q.id)
    const otro = { ...cliente, id: crypto.randomUUID() }
    await expect(guardarExp(ANA, abrirExpediente(q, otro, '2027-02-08', 'x'), otro, q.id)).rejects.toThrow(/ya se ha atendido/)
    const d = await cargar(ANA)
    expect(d.clientes.filter((c) => c.nombre === 'Eva')).toHaveLength(1)
    expect(d.expedientes.find((x) => x.id === e.id)).toEqual({ ...e, ...r })
  })

  it('guarda el archivo del expediente y rechaza rutas de otro despacho', async () => {
    const d = await cargar(ANA)
    expect(d.despacho).toBe(A)
    const e = d.expedientes[0]!
    const con = (ruta: string) => anadirDocumento(e, { titulo: 'T', tipo: 'Otro', requerido: '' }, { id: crypto.randomUUID(), ruta, mime: 'application/pdf', tamano: 5 }, '2027-02-08')
    await expect(guardarExp(ANA, con(`${B}/${e.id}/a.pdf`))).rejects.toThrow(/check constraint/)
    const nuevo = con(`${A}/${e.id}/a.pdf`)
    const r = await guardarExp(ANA, nuevo)
    expect((await cargar(ANA)).expedientes.find((x) => x.id === e.id)).toEqual({ ...nuevo, ...r })
  })

  it('no pisa los cambios de otra persona ni reescribe la cronología', async () => {
    const e = (await cargar(ANA)).expedientes.find((x) => x.tareas.length === 0 && x.actuaciones.length)!
    const con = { ...e, tareas: [{ id: crypto.randomUUID(), titulo: 'T', vence: '2027-02-09', hecha: false }] }
    expect((await guardarExp(ANA, con)).version).toBe(e.version + 1)
    await expect(guardarExp(ANA, e)).rejects.toThrow(/ha cambiado/)
    await guardarExp(ANA, { ...e, version: e.version + 1, actuaciones: [] })
    const final = (await cargar(ANA)).expedientes.find((x) => x.id === e.id)!
    expect(final.tareas).toEqual([])
    expect(final.actuaciones).toEqual(e.actuaciones)
    await expect(guardarExp(BLAS, final)).rejects.toThrow(/ha cambiado/)
  })
})

describe('Lectura con IA', () => {
  it('guarda texto y propuestas pendientes, sin tocar la ficha, y una sola vez', async () => {
    const e = (await cargar(ANA)).expedientes[0]!
    const doc = await crearLeible(ANA, e.id, A)
    const { lectura: id, cliente } = await iniciar(ANA, doc)
    const otra = await iniciar(ANA, doc)
    expect(cliente).toBe(e.cliente.nombre)
    await expect(terminar(BLAS, id, [])).rejects.toThrow(/no está abierta/)
    await expect(terminar(ANA, id, [], [])).rejects.toThrow(/no válida/)
    await expect(terminar(ANA, id, [{ campo: 'inventado', valor: 'x', cita: 'x' }])).rejects.toThrow(/check constraint/)
    await terminar(ANA, id, [{ campo: 'cuantia', valor: '10.00', cita: '10,00 euros' }])
    const d = (await cargar(ANA)).expedientes.find((x) => x.id === e.id)!
    expect(d.ficha).toEqual(e.ficha)
    expect(d.documentos.find((x) => x.id === doc)!.extracciones).toMatchObject([{ campo: 'cuantia', estado: 'pendiente' }])
    expect(d.actuaciones.some((a) => a.texto === 'Documento leído con IA: Auto')).toBe(true)
    await expect(terminar(ANA, id, [])).rejects.toThrow(/no está abierta/)
    await expect(terminar(ANA, otra.lectura, [])).rejects.toThrow(/ya se ha leído/)
    await expect(iniciar(ANA, doc)).rejects.toThrow(/ya se ha leído/)
  })

  it('no lee documentos de otro despacho ni sin cuenta, y limita las lecturas por hora', async () => {
    const ajeno = await crearLeible(BLAS, expedienteB, B)
    await expect(iniciar(ANA, ajeno)).rejects.toThrow(/no existe/)
    await expect(iniciar(SIN_PERFIL, ajeno)).rejects.toThrow(/no existe/)
    await expect(iniciar(null, ajeno)).rejects.toThrow(/permission denied/)
    await expect(como(BLAS, 'delete from lecturas')).rejects.toThrow(/permission denied/)
    for (let i = 1; i < 20; i++) await iniciar(BLAS, ajeno)
    await expect(iniciar(BLAS, ajeno)).rejects.toThrow(/Demasiadas/)
  })
})

describe('Citas', () => {
  const RELATO = 'Quiero que revisen mi contrato de alquiler.'
  const libres = async () => (await como(null, 'select huecos_libres() as r')).rows[0]!.r as Hueco[]
  const pedir = (nombre: string, fecha: string | null, hora: string | null) =>
    como(null, `select enviar_consulta('otro', '{}', $1, '{}', $2, 'x@example.com', $3, $4)`, [RELATO, nombre, fecha, hora])
  const responder = (u: string | null, id: string, aceptar: boolean) => como(u, 'select responder_cita($1, $2)', [id, aceptar])
  const buscar = async (nombre: string) => (await cargar(ANA)).consultas.find((c) => c.nombre === nombre)!

  it('ofrece horas de lunes a viernes, desde mañana y durante dos semanas', async () => {
    const h = await libres()
    expect(h).toHaveLength(50)
    expect(h[0]).toEqual({ fecha: '2027-02-09', hora: '10:00' })
    expect(h.at(-1)).toEqual({ fecha: '2027-02-22', hora: '17:00' })
    expect(h.some((x) => [0, 6].includes(new Date(x.fecha).getUTCDay()))).toBe(false)
  })

  it('solo admite horas ofrecidas y completas, y la cita sigue siendo opcional', async () => {
    for (const [f, h] of [['2027-02-08', '10:00'], ['2027-02-13', '10:00'], ['2027-02-09', '03:00'], ['2027-03-30', '10:00'], ['2027-02-09', null], [null, '10:00']] as const)
      await expect(pedir('Mala', f, h)).rejects.toThrow(/no está libre/)
    await pedir('Sin cita', null, null)
    expect((await buscar('Sin cita')).cita).toBeNull()
    expect(await buscar('Mala')).toBeUndefined()
  })

  it('pedir no reserva; confirmar sí, y solo a una persona', async () => {
    await pedir('Uno', '2027-02-09', '10:00')
    await pedir('Dos', '2027-02-09', '10:00')
    expect(await libres()).toHaveLength(50)
    const [uno, dos] = [await buscar('Uno'), await buscar('Dos')]
    expect(uno.cita).toEqual({ fecha: '2027-02-09', hora: '10:00', estado: 'pedida', invitada: false })
    await responder(ANA, uno.id, true)
    expect(await libres()).toHaveLength(49)
    await expect(responder(ANA, uno.id, true)).rejects.toThrow(/ha cambiado/)
    await expect(responder(ANA, dos.id, true)).rejects.toThrow(/ya está ocupada/)
    await expect(pedir('Tres', '2027-02-09', '10:00')).rejects.toThrow(/no está libre/)
    await responder(ANA, uno.id, false)
    await responder(ANA, dos.id, true)
    expect((await buscar('Dos')).cita!.estado).toBe('confirmada')
  })

  it('archivar libera la hora y abrir el expediente la conserva', async () => {
    const dos = await buscar('Dos')
    await como(ANA, `update consultas set estado = 'archivada' where id = $1`, [dos.id])
    expect(await libres()).toHaveLength(50)
    await expect(responder(ANA, dos.id, false)).rejects.toThrow(/ha cambiado/)
    const uno = await buscar('Uno')
    await responder(ANA, uno.id, true)
    const confirmada = await buscar('Uno')
    const cliente = { ...CLIENTES[0]!, id: crypto.randomUUID(), nif: '', nombre: 'Uno' }
    await guardarExp(ANA, abrirExpediente(confirmada, cliente, '2027-02-08', 'x'), cliente, uno.id)
    expect(await libres()).toHaveLength(49)
  })

  it('otro despacho, una cuenta sin despacho o alguien sin cuenta no responden, y nadie cambia la hora', async () => {
    await pedir('Ajena', '2027-02-10', '11:00')
    const { id } = await buscar('Ajena')
    await expect(responder(BLAS, id, true)).rejects.toThrow(/ha cambiado/)
    await expect(responder(SIN_PERFIL, id, true)).rejects.toThrow(/ha cambiado/)
    await expect(responder(null, id, true)).rejects.toThrow(/permission denied/)
    await expect(como(ANA, `update consultas set cita_estado = 'confirmada' where id = $1`, [id])).rejects.toThrow(/permission denied/)
    await expect(como(null, `select * from private.huecos($1)`, [A])).rejects.toThrow(/permission denied/)
    expect((await buscar('Ajena')).cita!.estado).toBe('pedida')
  })
})

describe('Google Calendar', () => {
  const llamar = async (u: string | null, f: string, ...v: unknown[]) => (await como(u, `select ${f}(${v.map((_, i) => `$${i + 1}`).join(', ')}) as r`, v)).rows[0]!.r
  const CIFRADO = 'x'.repeat(40)
  const preparar = (u: string | null, id: string) => llamar(u, 'preparar_invitacion', id) as Promise<{ confirmada: boolean; enviada: boolean; usuario: string | null; permiso: string | null; email: string; calendario: string | null }>
  const nueva = async (nombre: string, hora: string) => {
    await como(null, `select enviar_consulta('otro', '{}', 'Quiero que revisen mi contrato.', '{}', $1, 'x@example.com', '2027-02-18', $2)`, [nombre, hora])
    return (await cargar(ANA)).consultas.find((c) => c.nombre === nombre)!.id
  }
  const invitada = async (id: string) => (await cargar(ANA)).consultas.find((c) => c.id === id)!.cita!.invitada

  it('cada persona tiene su conexión, y nadie más la ve', async () => {
    expect(await llamar(ANA, 'google_conectado')).toBe(false)
    await llamar(ANA, 'guardar_conexion_google', CIFRADO)
    await llamar(ANA, 'guardar_calendario_google', 'tareas-ana')
    expect(await llamar(ANA, 'conexion_google')).toEqual({ usuario: ANA, permiso: CIFRADO, calendario: 'tareas-ana' })
    expect(await llamar(BLAS, 'conexion_google')).toBeNull()
    await llamar(BLAS, 'borrar_conexion_google')
    expect(await llamar(ANA, 'google_conectado')).toBe(true)
    await expect(llamar(SIN_PERFIL, 'guardar_conexion_google', CIFRADO)).rejects.toThrow(/no tiene despacho/)
    for (const u of [ANA, BLAS]) await expect(como(u, 'select * from private.conexiones_google')).rejects.toThrow(/permission denied/)
    for (const f of ['google_conectado', 'conexion_google', 'borrar_conexion_google']) await expect(llamar(null, f)).rejects.toThrow(/permission denied/)
  })

  it('la invitación sigue a la cita: solo se envía si está confirmada y se retira si deja de estarlo', async () => {
    const id = await nueva('Invitada', '10:00')
    expect(await preparar(ANA, id)).toMatchObject({ confirmada: false, enviada: false, permiso: null })
    await llamar(ANA, 'responder_cita', id, true)
    expect(await preparar(ANA, id)).toMatchObject({ confirmada: true, enviada: false, usuario: ANA, permiso: CIFRADO, email: 'x@example.com' })
    await llamar(ANA, 'guardar_calendario_google', 'citas-ana', id)
    await llamar(ANA, 'anotar_invitacion', id, true)
    expect(await invitada(id)).toBe(true)
    await llamar(ANA, 'responder_cita', id, false)
    expect(await preparar(ANA, id)).toMatchObject({ confirmada: false, enviada: true, usuario: ANA, calendario: 'citas-ana' })
    await llamar(ANA, 'anotar_invitacion', id, false)
    expect(await invitada(id)).toBe(false)
    expect(await llamar(ANA, 'conexion_google')).toMatchObject({ calendario: 'tareas-ana' })
  })

  it('una cita solo está en una cuenta, aunque la gestionen dos compañeros', async () => {
    const EVA = '00000000-0000-4000-8000-0000000000a2'
    await db.exec(`insert into auth.users values ('${EVA}'); insert into public.perfiles (id, despacho_id, nombre) values ('${EVA}', '${A}', 'Eva')`)
    const id = await nueva('Compartida', '11:00')
    await llamar(EVA, 'responder_cita', id, true)
    expect(await preparar(EVA, id)).toMatchObject({ usuario: null, permiso: null })
    expect(await preparar(ANA, id)).toMatchObject({ usuario: ANA })
    await llamar(EVA, 'guardar_conexion_google', 'y'.repeat(40))
    expect(await preparar(EVA, id)).toMatchObject({ usuario: ANA })
    await llamar(ANA, 'anotar_invitacion', id, true)
    await llamar(ANA, 'borrar_conexion_google')
    expect(await llamar(ANA, 'google_conectado')).toBe(false)
    expect(await preparar(EVA, id)).toMatchObject({ enviada: true, usuario: null })
    // Al volver a conectar se usan los mismos calendarios.
    await llamar(ANA, 'guardar_conexion_google', CIFRADO)
    expect(await preparar(EVA, id)).toMatchObject({ enviada: true, usuario: ANA, calendario: 'citas-ana' })
  })

  it('otro despacho no ve, no prepara ni altera una invitación ajena', async () => {
    const id = await nueva('Protegida', '12:00')
    await llamar(ANA, 'responder_cita', id, true)
    await preparar(ANA, id)
    await llamar(ANA, 'anotar_invitacion', id, true)
    for (const u of [BLAS, SIN_PERFIL]) {
      await expect(preparar(u, id)).rejects.toThrow(/no existe/)
      await llamar(u, 'anotar_invitacion', id, false)
      await llamar(u, 'guardar_calendario_google', 'ajeno', id)
      expect((await como(u, 'select 1 from invitaciones where consulta_id = $1', [id])).rows).toHaveLength(0)
    }
    await expect(preparar(null, id)).rejects.toThrow(/permission denied/)
    await expect(como(ANA, 'update invitaciones set enviada = false')).rejects.toThrow(/permission denied/)
    expect(await preparar(ANA, id)).toMatchObject({ enviada: true, calendario: 'citas-ana' })
  })
})

describe('Instalación', () => {
  it('exige crear antes el usuario y carga los mismos datos ficticios que usa la aplicación', async () => {
    const vacia = await crear()
    await expect(vacia.exec(instalar)).rejects.toThrow(/Crea primero/)
    await vacia.exec('rollback')
    await vacia.exec(`insert into auth.users values ('${ANA}')`)
    await vacia.exec(instalar)
    const previa = db
    db = vacia
    try {
      const d = await cargar(ANA)
      expect(d.usuario).toBe('Clara Montalbán')
      const sinIds = (v: unknown) => JSON.parse(JSON.stringify(v, (k, x) => (k === 'id' ? undefined : x)))
      const orden = (l: Expediente[]) => [...l].sort((a, b) => a.referencia.localeCompare(b.referencia))
      expect(sinIds(d.expedientes)).toEqual(sinIds(orden(EXPEDIENTES)))
      expect(sinIds(d.consultas)).toEqual(sinIds(CONSULTAS))
      expect((await crearExpediente(ANA, d.clientes[0]!.id)).referencia).toBe('2027/0001')
    } finally {
      db = previa
    }
  }, 30_000)
})

describe('correos con IA', () => {
  const pedir = async (u: string | null, expediente: string) =>
    (await como(u, 'select iniciar_correo($1) as r', [expediente])).rows[0]!.r as { uso: string; datos: Record<string, unknown> }

  it('solo da lo necesario: sin datos de contacto, notas internas ni lo que contó el cliente', async () => {
    const cliente = String((await como(ANA, `insert into clientes (tipo, nombre, nif, email, telefono, notas) values ('persona', 'Nora', '12345678Z', 'nora@example.com', '600111222', 'secreto') returning id`)).rows[0]!.id)
    const e = await crearExpediente(ANA, cliente)
    for (const t of ['Nota: aceptaría menos', 'Relato del cliente: «me deben dinero»', 'Respuestas del cliente. ¿Urge? Sí.', 'Demanda presentada'])
      await como(ANA, `insert into actuaciones (expediente_id, fecha, texto) values ($1, '2027-02-01', $2)`, [e.id, t])
    await como(ANA, `insert into documentos_requeridos (expediente_id, nombre) values ($1, 'Contrato')`, [e.id])
    const { datos } = await pedir(ANA, String(e.id))
    expect(datos).toMatchObject({ hoy: '2027-02-08', documentos_que_faltan: ['Contrato'], documentos_recibidos: [] })
    expect((datos.novedades as { texto: string }[]).map((n) => n.texto)).toContain('Demanda presentada')
    expect(JSON.stringify(datos)).not.toMatch(/12345678Z|nora@|600111222|secreto|aceptaría|me deben|Urge/)
  })

  it('otro despacho no puede pedirlo, verlo ni cerrarlo', async () => {
    const e = await crearExpediente(ANA, clienteA)
    await expect(pedir(BLAS, String(e.id))).rejects.toMatchObject({ code: 'LX404' })
    await expect(pedir(SIN_PERFIL, String(e.id))).rejects.toMatchObject({ code: 'LX404' })
    await expect(pedir(null, String(e.id))).rejects.toMatchObject({ code: '42501' })
    const { uso } = await pedir(ANA, String(e.id))
    const ver = async (u: string) => (await como(u, 'select terminada_en, tokens_salida from lecturas where id = $1', [uso])).rows
    await como(BLAS, `select cerrar_correo($1, 'm', 1, 9)`, [uso])
    expect(await ver(BLAS)).toEqual([])
    expect((await ver(ANA))[0]!.terminada_en).toBeNull()
    await como(ANA, `select cerrar_correo($1, 'm', 1, 9)`, [uso])
    expect((await ver(ANA))[0]!.tokens_salida).toBe(9)
  })

  it('no sirve para guardar una lectura', async () => {
    const e = await crearExpediente(ANA, clienteA)
    const { uso } = await pedir(ANA, String(e.id))
    await expect(terminar(ANA, uso, [])).rejects.toMatchObject({ code: 'LX409' })
  })

  it('comparte el límite de 20 por hora con la lectura', async () => {
    const e = await crearExpediente(BLAS, clienteB)
    const usadas = Number((await como(BLAS, `select count(*) as n from lecturas where iniciada_en > now() - interval '1 hour'`)).rows[0]!.n)
    for (let i = usadas; i < 20; i++) await pedir(BLAS, String(e.id))
    await expect(pedir(BLAS, String(e.id))).rejects.toMatchObject({ code: 'LX429' })
    await expect(iniciar(BLAS, await crearLeible(BLAS, String(e.id), B))).rejects.toMatchObject({ code: 'LX429' })
  })
})

describe('puesta al día con IA', () => {
  type Contexto = { documentos: { id: string }[]; documentos_omitidos: string[]; documentos_sin_leer: string[]; actuaciones: unknown[]; actuaciones_omitidas: number }
  const pedir = async (u: string | null, expediente: string) =>
    (await como(u, 'select iniciar_puesta($1) as r', [expediente])).rows[0]!.r as { uso: string; hoy: string; datos: Contexto }
  const guardar = (u: string | null, uso: string, resultado: unknown = { resumen: [] }) => como(u, `select guardar_puesta($1, $2, 'm', 3, 4)`, [uso, resultado === null ? null : JSON.stringify(resultado)])
  const ver = async (u: string | null, expediente: string) => (await como(u, 'select ver_puesta($1) as r', [expediente])).rows[0]?.r as { vigente: boolean; autor: string; resultado: unknown } | null | undefined
  const nuevo = async (u = ANA, cliente = clienteA) => String((await crearExpediente(u, cliente)).id)
  const documento = (e: string, titulo: string, paginas: unknown) =>
    como(ANA, `insert into documentos (expediente_id, titulo, tipo, fecha, paginas) values ($1, $2, 'x', '2027-01-01', $3) returning id`, [e, titulo, JSON.stringify(paginas)])

  // El límite por hora es común a todo el archivo.
  beforeEach(() => db.exec(`update lecturas set iniciada_en = now() - interval '2 hours' where despacho_id = '${A}'`))

  it('envía un solo expediente, sin NIF, contacto, notas ni relato del cliente', async () => {
    const cliente = String((await como(ANA, `insert into clientes (tipo, nombre, nif, contacto, email, telefono, notas) values ('persona', 'Olga', '87654321X', 'Olguita', 'olga@example.com', '600333444', 'secreto') returning id`)).rows[0]!.id)
    const e = await nuevo(ANA, cliente), otro = await nuevo()
    await como(ANA, `insert into actuaciones (expediente_id, fecha, texto) values ($1, '2027-02-01', 'De este'), ($2, '2027-02-01', 'De otro asunto')`, [e, otro])
    for (const t of ['Relato del cliente: «me deben dinero»', 'Respuestas del cliente. ¿Urge? Sí.']) await como(ANA, `insert into actuaciones (expediente_id, fecha, texto) values ($1, '2027-02-01', $2)`, [e, t])
    await documento(e, 'Auto', [['Se admite']])
    await documento(e, 'Escaneado', [])
    const { datos, hoy } = await pedir(ANA, e)
    expect(hoy).toBe('2027-02-08')
    expect(datos).toMatchObject({ cliente: 'Olga', documentos: [{ titulo: 'Auto', paginas: [['Se admite']] }], documentos_sin_leer: ['Escaneado'], actuaciones: [{ texto: 'De este' }], documentos_omitidos: [], actuaciones_omitidas: 0 })
    expect(JSON.stringify(datos)).not.toMatch(/87654321X|Olguita|olga@|600333444|secreto|otro asunto|me deben|Urge/)
  })

  it('lo que no cabe se queda fuera entero y se dice', async () => {
    const e = await nuevo()
    const largo = String((await documento(e, 'Largo', [['x'.repeat(149_000)]])).rows[0]!.id)
    await como(ANA, `insert into documentos (expediente_id, titulo, tipo, fecha, paginas) values ($1, 'Reciente', 'x', '2027-02-01', $2)`, [e, JSON.stringify([['y'.repeat(2000)]])])
    for (let i = 0; i < 7; i++) await como(ANA, `insert into actuaciones (expediente_id, fecha, texto) values ($1, '2027-02-01', $2)`, [e, 'z'.repeat(8000)])
    const { datos } = await pedir(ANA, e)
    expect(datos.documentos).toMatchObject([{ titulo: 'Reciente' }])
    expect(datos.documentos_omitidos).toEqual([largo])
    expect([datos.actuaciones.length, datos.actuaciones_omitidas]).toEqual([6, 1])
  })

  it('otro despacho, una cuenta sin despacho o alguien sin cuenta no la piden, no la ven ni la guardan', async () => {
    const e = await nuevo()
    await expect(pedir(BLAS, e)).rejects.toMatchObject({ code: 'LX404' })
    await expect(pedir(SIN_PERFIL, e)).rejects.toMatchObject({ code: 'LX404' })
    await expect(pedir(null, e)).rejects.toMatchObject({ code: '42501' })
    const { uso } = await pedir(ANA, e)
    await expect(guardar(BLAS, uso)).rejects.toMatchObject({ code: 'LX409' })
    await expect(guardar(null, uso)).rejects.toMatchObject({ code: '42501' })
    await guardar(ANA, uso, { resumen: ['privado'] })
    expect(await ver(ANA, e)).toMatchObject({ vigente: true, autor: 'Ana', resultado: { resumen: ['privado'] } })
    expect(await ver(BLAS, e)).toBeFalsy()
    expect(await ver(SIN_PERFIL, e)).toBeFalsy()
    await expect(ver(null, e)).rejects.toMatchObject({ code: '42501' })
    expect((await como(BLAS, 'select resultado from lecturas where id = $1', [uso])).rows).toEqual([])
    await expect(como(ANA, `select private.contexto_puesta($1, $2)`, [expedienteB, B])).rejects.toMatchObject({ code: '42501' })
    await expect(como(ANA, `update lecturas set resultado = '{}' where id = $1`, [uso])).rejects.toMatchObject({ code: '42501' })
  })

  it('avisa si el expediente ha cambiado, aunque no suba su versión', async () => {
    const e = await nuevo()
    await guardar(ANA, (await pedir(ANA, e)).uso)
    expect((await ver(ANA, e))!.vigente).toBe(true)
    await documento(e, 'Nuevo', [['Leído después']])
    expect((await ver(ANA, e))!.vigente).toBe(false)
  })

  it('no toca el expediente, solo se guarda una vez y un fallo conserva la anterior', async () => {
    const e = await nuevo()
    const foto = async () => JSON.stringify((await cargar(ANA)).expedientes.find((x) => x.id === e))
    const antes = await foto()
    const { uso } = await pedir(ANA, e)
    await expect(guardar(ANA, uso, [])).rejects.toMatchObject({ code: '22023' })
    await guardar(ANA, uso, { resumen: ['primera'] })
    await expect(guardar(ANA, uso)).rejects.toMatchObject({ code: 'LX409' })
    await guardar(ANA, (await pedir(ANA, e)).uso, null)
    expect((await ver(ANA, e))!.resultado).toEqual({ resumen: ['primera'] })
    expect(await foto()).toBe(antes)
  })

  it('no se mezcla con los correos ni las lecturas, y comparte su límite de 20 por hora', async () => {
    const e = await nuevo()
    const correo = ((await como(ANA, 'select iniciar_correo($1) as r', [e])).rows[0]!.r as { uso: string }).uso
    await expect(guardar(ANA, correo)).rejects.toMatchObject({ code: 'LX409' })
    const { uso } = await pedir(ANA, e)
    await expect(terminar(ANA, uso, [])).rejects.toMatchObject({ code: 'LX409' })
    for (let i = 2; i < 20; i++) await pedir(ANA, e)
    await expect(pedir(ANA, e)).rejects.toMatchObject({ code: 'LX429' })
    await expect(como(ANA, 'select iniciar_correo($1)', [e])).rejects.toMatchObject({ code: 'LX429' })
  })
})

describe('recepción con IA', () => {
  const abrir = async () => String((await como(null, 'select iniciar_recepcion() as r')).rows[0]!.r)
  const cerrar = (id: string, u: string | null = null) => como(u, `select cerrar_recepcion($1, 'haiku', 900, 120)`, [id])
  beforeEach(() => db.exec('delete from recepciones where despacho_id = (select id from despachos where recibe_consultas)'))

  it('sin cuenta se abre y se cierra una vez, solo con el gasto, y nadie sin cuenta lo ve', async () => {
    const id = await abrir()
    await cerrar(id)
    await expect(cerrar(id)).rejects.toThrow(/no está abierta/)
    await expect(cerrar(crypto.randomUUID())).rejects.toThrow(/no está abierta/)
    await expect(como(null, 'select * from recepciones')).rejects.toThrow(/permission denied/)
    await expect(como(null, `insert into recepciones (despacho_id) values ('${A}')`)).rejects.toThrow(/permission denied/)
    const { rows } = await como(ANA, 'select * from recepciones')
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ despacho_id: A, modelo: 'haiku', tokens_entrada: 900, tokens_salida: 120 })
    expect(Object.keys(rows[0]!).sort()).toEqual(['despacho_id', 'id', 'iniciada_en', 'modelo', 'terminada_en', 'tokens_entrada', 'tokens_salida'])
    await expect(como(ANA, 'delete from recepciones')).rejects.toThrow(/permission denied/)
  })

  it('se para a las 30 por hora y a las 150 por día, sin gastar el límite del despacho', async () => {
    await db.exec(`insert into recepciones (despacho_id) select '${A}' from generate_series(1, 30)`)
    await expect(abrir()).rejects.toThrow(/Demasiados/)
    await db.exec('delete from lecturas')
    const e = String((await crearExpediente(ANA, clienteA)).id)
    await como(ANA, 'select iniciar_puesta($1)', [e])
    await db.exec(`update recepciones set iniciada_en = now() - interval '2 hours'`)
    await abrir()
    await db.exec(`insert into recepciones (despacho_id, iniciada_en) select '${A}', now() - interval '3 hours' from generate_series(1, 120)`)
    await expect(abrir()).rejects.toThrow(/Demasiados/)
  })

  it('agotada la IA, la consulta se sigue pudiendo enviar con lo añadido', async () => {
    await db.exec(`insert into recepciones (despacho_id) select '${A}' from generate_series(1, 30)`)
    const largo = { ...Object.fromEntries([1, 2, 3].map((n) => [`ia:¿${n}${'a'.repeat(157)}?`, 'b'.repeat(250)])), 'senal:peligro': 'c'.repeat(200), 'senal:laboral': 'd'.repeat(200), 'senal:judicial': 'e'.repeat(200), persona: 'Sí', hecho: 'x'.repeat(200) }
    await como(null, `select enviar_consulta('laboral', $1, 'Me despidieron ayer mismo.', '{}', 'Iris', 'iris@example.com')`, [largo])
    expect((await cargar(ANA)).consultas.find((c) => c.nombre === 'Iris')!.respuestas).toEqual(largo)
  })
})
