import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const getSession = vi.fn()
vi.mock('./servidor', () => ({ supabase: { auth: { getSession, onAuthStateChange: vi.fn() } } }))

const nunca = () => new Promise<never>(() => {})
const sesion = { data: { session: { user: { id: 'u' } } } }

beforeEach(() => {
  vi.resetModules()
  vi.useFakeTimers()
  vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'prueba')
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} })
  const oauth2 = {
    hasGrantedAllScopes: () => true,
    initTokenClient: (o: { callback: (r: object) => void }) => ({ requestAccessToken: () => o.callback({ access_token: 'x', expires_in: 3600 }) }),
  }
  vi.stubGlobal('window', { google: { accounts: { oauth2 } } })
  getSession.mockReset().mockResolvedValue(sesion)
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
