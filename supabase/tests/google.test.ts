import { beforeEach, expect, it, vi } from 'vitest'

/** Ejecuta la función real del servidor con Google y la base de datos imitados. */
const ANA = '00000000-0000-4000-8000-0000000000a1'
const EVA = '00000000-0000-4000-8000-0000000000a2'
const CITA = '11111111-1111-4111-8111-111111111111'
const PERMISO = 'https://www.googleapis.com/auth/calendar.app.created'

interface Peticion { metodo: string; url: string; cuerpo: string }
let conexiones: Record<string, { permiso: string; tareas: string | null; citas: string | null }>
let cita: { confirmada: boolean; enviada: boolean; de: string }
let calendarios: Map<string, Map<string, { status: string }>>
let google: Peticion[]
let secreto: string | undefined
let fallar: (p: Peticion) => Response | undefined
let atender: (r: Request) => Promise<Response>

const json = (cuerpo: unknown, status = 200) => Response.json(cuerpo, { status })

function base(funcion: string, v: Record<string, string>, usuario: string): Response {
  const mia = conexiones[usuario]
  if (funcion === 'conexion_google') return json(mia ? { usuario, permiso: mia.permiso, calendario: mia.tareas } : null)
  if (funcion === 'guardar_conexion_google') conexiones[usuario] = { tareas: null, citas: null, ...mia, permiso: v.permiso! }
  if (funcion === 'borrar_conexion_google') delete conexiones[usuario]
  if (funcion === 'guardar_calendario_google') conexiones[cita.de]!.citas = v.calendario!
  if (funcion === 'anotar_invitacion') cita.enviada = Boolean(v.enviada)
  if (funcion === 'preparar_invitacion') {
    if (v.consulta !== CITA) return json({ code: 'LX404' }, 400)
    const de = conexiones[cita.de]
    return json({ confirmada: cita.confirmada, enviada: cita.enviada, fecha: '2027-02-10', hora: '10:00', nombre: 'Nerea', email: 'nerea@example.com', despacho: 'Montalbán Rueda, abogados', demostracion: true,
      usuario: de ? cita.de : null, permiso: de?.permiso ?? null, calendario: de?.citas ?? null })
  }
  return new Response(null, { status: 204 })
}

function calendario({ metodo, url, cuerpo }: Peticion): Response {
  const [, cal, id] = /\/calendars(?:\/([^/?]+))?(?:\/events)?(?:\/(\w+))?/.exec(url)!
  if (!cal) {
    const nuevo = `cal${calendarios.size + 1}`
    calendarios.set(nuevo, new Map())
    return json({ id: nuevo })
  }
  const eventos = calendarios.get(cal)
  if (!eventos) return json({}, 404)
  if (metodo === 'GET') return json({ id: cal })
  if (metodo === 'DELETE') {
    const e = eventos.get(id!)
    if (!e) return json({}, 404)
    if (e.status === 'cancelled') return json({}, 410)
    e.status = 'cancelled'
    return new Response(null, { status: 204 })
  }
  const e = JSON.parse(cuerpo)
  if (metodo === 'POST' && eventos.has(e.id)) return json({}, 409)
  eventos.set(e.id, e)
  return json(e)
}

const token = (usuario: string) => `Bearer x.${btoa(JSON.stringify({ sub: usuario }))}.x`
const pedir = async (accion: string, resto: object = {}, usuario = ANA) => {
  const r = await atender(new Request('https://f', { method: 'POST', headers: { authorization: token(usuario) }, body: JSON.stringify({ accion, ...resto }) }))
  return await r.json() as Record<string, unknown>
}
const invitar = (usuario = ANA) => pedir('invitar', { consulta: CITA }, usuario)
const avisos = () => google.filter((p) => p.url.includes('sendUpdates=all')).map((p) => p.metodo)

beforeEach(async () => {
  conexiones = {}
  calendarios = new Map()
  google = []
  cita = { confirmada: true, enviada: false, de: ANA }
  secreto = 'secreto'
  fallar = () => undefined
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.stubGlobal('Deno', {
    env: { get: (n: string) => ({ SUPABASE_URL: 'https://base', GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: secreto })[n] },
    serve: (f: typeof atender) => { atender = f },
  })
  vi.stubGlobal('fetch', async (url: string, o: RequestInit) => {
    const cuerpo = String(o.body ?? '')
    if (url.startsWith('https://base')) return base(url.split('/').pop()!, JSON.parse(cuerpo), JSON.parse(atob(new Headers(o.headers).get('authorization')!.split('.')[1]!)).sub)
    const p = { metodo: o.method!, url, cuerpo }
    google.push(p)
    const fallo = fallar(p)
    if (fallo) return fallo
    if (url.endsWith('/token')) return json({ access_token: 'corto', expires_in: 3599, scope: PERMISO, ...(cuerpo.includes('authorization_code') && { refresh_token: 'DURADERO' }) })
    if (url.endsWith('/revoke')) return json({})
    return calendario(p)
  })
  vi.resetModules()
  const ruta = '../functions/google-calendar/index.ts'
  await import(/* @vite-ignore */ ruta)
})

it('guarda el permiso duradero cifrado y nunca lo devuelve', async () => {
  const r = [await pedir('conectar', { codigo: 'abc' }), await pedir('permiso')]
  expect(r[1]).toEqual({ token: 'corto', segundos: 3599, calendario: null })
  expect(JSON.stringify([r, conexiones])).not.toContain('DURADERO')
  expect(google.at(-1)!.cuerpo).toContain('refresh_token=DURADERO')
})

it('el permiso de una persona no sirve copiado en la cuenta de otra', async () => {
  await pedir('conectar', { codigo: 'abc' })
  conexiones[EVA] = { ...conexiones[ANA]! }
  expect(await pedir('permiso', {}, EVA)).toEqual({ motivo: 'caducado' })
  expect(google.filter((p) => p.cuerpo.includes('DURADERO'))).toHaveLength(0)
})

it('no guarda una conexión incompleta', async () => {
  fallar = (p) => (p.url.endsWith('/token') ? json({ access_token: 'corto', scope: 'openid' }) : undefined)
  expect(await pedir('conectar', { codigo: 'abc' })).toEqual({ motivo: 'permiso' })
  fallar = (p) => (p.url.endsWith('/token') ? json({ access_token: 'corto', scope: PERMISO }) : undefined)
  expect(await pedir('conectar', { codigo: 'abc' })).toEqual({ motivo: 'repetir' })
  expect(google.at(-1)!.url).toContain('/revoke')
  secreto = undefined
  expect(await pedir('conectar', { codigo: 'abc' })).toEqual({ motivo: 'sin_configurar' })
  expect(conexiones).toEqual({})
})

it('si Google retira el permiso, deja de estar conectado', async () => {
  await pedir('conectar', { codigo: 'abc' })
  fallar = (p) => (p.url.endsWith('/token') ? json({ error: 'invalid_grant' }, 400) : undefined)
  expect(await invitar()).toEqual({ motivo: 'caducado' })
  expect(conexiones).toEqual({})
  expect(await pedir('permiso')).toEqual({ motivo: 'sin_conexion' })
})

it('al desconectar retira el permiso y borra la conexión aunque Google falle', async () => {
  await pedir('conectar', { codigo: 'abc' })
  expect(await pedir('desconectar')).toEqual({ retirado: true })
  await pedir('conectar', { codigo: 'abc' })
  fallar = (p) => (p.url.endsWith('/revoke') ? json({}, 500) : undefined)
  expect(await pedir('desconectar')).toEqual({ retirado: false })
  expect(conexiones).toEqual({})
})

it('invita una sola vez, con la hora y sin el caso', async () => {
  await pedir('conectar', { codigo: 'abc' })
  expect(await invitar()).toEqual({ invitada: true })
  expect(await invitar()).toEqual({ invitada: true })
  expect(avisos()).toEqual(['POST'])
  const e = JSON.parse(google.find((p) => p.url.includes('sendUpdates'))!.cuerpo)
  expect(e).toMatchObject({ id: expect.stringMatching(/^[a-v0-9]{5,1024}$/), start: { dateTime: '2027-02-10T10:00:00', timeZone: 'Europe/Madrid' }, end: { dateTime: '2027-02-10T11:00:00' }, attendees: [{ email: 'nerea@example.com', displayName: 'Nerea' }] })
  expect(e.description).toContain('ficticio')
})

it('un compañero puede cancelar, y se puede volver a confirmar sin duplicar', async () => {
  await pedir('conectar', { codigo: 'abc' })
  await invitar()
  cita.confirmada = false
  expect(await invitar(EVA)).toEqual({ invitada: false })
  cita.confirmada = true
  expect(await invitar()).toEqual({ invitada: true })
  expect(avisos()).toEqual(['POST', 'DELETE', 'POST', 'PUT'])
  expect(calendarios.size).toBe(1)
  expect([...calendarios.get('cal1')!.values()]).toMatchObject([{ status: 'confirmed' }])
})

it('no da por avisado al cliente si Google falla, y deja repetirlo', async () => {
  await pedir('conectar', { codigo: 'abc' })
  fallar = (p) => (p.url.includes('/events') ? json({ error: { errors: [{ reason: 'calendarUsageLimits' }] } }, 403) : undefined)
  expect(await invitar()).toEqual({ motivo: 'limite' })
  expect(cita.enviada).toBe(false)
  fallar = () => undefined
  expect(await invitar()).toEqual({ invitada: true })
  expect(calendarios.size).toBe(1)
})

it('si el calendario se borró crea otro, y al cancelar dice que no pudo retirarla', async () => {
  await pedir('conectar', { codigo: 'abc' })
  await invitar()
  calendarios.clear()
  cita.confirmada = false
  expect(await invitar()).toEqual({ motivo: 'perdida' })
  expect(cita.enviada).toBe(false)
  cita.confirmada = true
  expect(await invitar()).toEqual({ invitada: true })
})

it('rechaza sin llamar a Google lo que no existe o no tiene conexión', async () => {
  expect(await invitar()).toEqual({ motivo: 'sin_conexion' })
  expect(await pedir('invitar', { consulta: '../x' })).toEqual({ motivo: 'no_existe' })
  expect(await pedir('invitar', { consulta: EVA })).toEqual({ motivo: 'no_existe' })
  expect(await pedir('borrar_todo')).toEqual({ motivo: 'otro' })
  expect(google).toEqual([])
})
