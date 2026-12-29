import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const getSession = vi.fn()
const servidor = vi.fn()
const guardarCalendarioGoogle = vi.fn(async () => {})
vi.mock('./servidor', () => ({ supabase: { auth: { getSession, onAuthStateChange: vi.fn() } }, llamarGoogle: servidor, googleConectado: async () => false, guardarCalendarioGoogle }))

const nunca = () => new Promise<never>(() => {})
const sesion = { data: { session: { user: { id: 'u' } } } }

beforeEach(() => {
  vi.resetModules()
  vi.useFakeTimers()
  vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'prueba')
  vi.stubGlobal('localStorage', { getItem: () => 'antiguo', removeItem: () => {} })
  const oauth2 = {
    hasGrantedAllScopes: () => true,
    initCodeClient: (o: { callback: (r: object) => void }) => ({ requestCode: () => o.callback({ code: 'abc' }) }),
  }
  vi.stubGlobal('window', { google: { accounts: { oauth2 } } })
  getSession.mockReset().mockResolvedValue(sesion)
  guardarCalendarioGoogle.mockClear()
  servidor.mockReset().mockImplementation(async ({ accion }: { accion: string }) => ({ datos: accion === 'permiso' ? { token: 'x', segundos: 3600, calendario: null } : {} }))
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

it.each(['Google', 'la sesión'])('si %s no responde, avisa y deja volver a sincronizar', async (quien) => {
  const { conectar, enviarTareas } = await import('./google')
  const bien = async () => new Response(JSON.stringify({ id: 'c', items: [] }))
  const red = vi.fn(quien === 'Google' ? nunca : bien)
  vi.stubGlobal('fetch', red)
  if (quien !== 'Google') getSession.mockImplementationOnce(nunca)
  await conectar()

  let fin: unknown = 'esperando'
  enviarTareas([]).catch((e) => { fin = e.motivo })
  await vi.advanceTimersByTimeAsync(60_000)
  expect(fin).toBe('tarde')

  red.mockImplementation(bien)
  await expect(enviarTareas([])).resolves.toEqual({ nuevas: 0, cambiadas: 0, quitadas: 0 })
})

it('aprovecha el calendario que recordaba el navegador y pide un permiso nuevo solo cuando caduca', async () => {
  const { enviarTareas } = await import('./google')
  const red = vi.fn(async (_url: string) => new Response(JSON.stringify({ id: 'c', items: [] })))
  vi.stubGlobal('fetch', red)
  await enviarTareas([])
  await enviarTareas([])
  expect(red.mock.calls[0]![0]).toContain('/calendars/antiguo')
  expect(guardarCalendarioGoogle).toHaveBeenCalledExactlyOnceWith('antiguo')
  expect(servidor).toHaveBeenCalledTimes(1)
  await vi.advanceTimersByTimeAsync(3_600_000)
  await enviarTareas([])
  expect(servidor).toHaveBeenCalledTimes(2)
})

it('si el servidor ya no tiene la conexión, deja de mostrarse como conectado', async () => {
  const { conectar, conexionGoogle, enviarInvitacion } = await import('./google')
  await conectar()
  expect(conexionGoogle.leer()).toBe(true)
  servidor.mockResolvedValue({ motivo: 'caducado' })
  await expect(enviarInvitacion('x')).rejects.toMatchObject({ motivo: 'caducado' })
  expect(conexionGoogle.leer()).toBe(false)
})
