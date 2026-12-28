import { FalloGoogle, prepararCalendario, sincronizar, type Evento, type Pedir } from '../dominio/google'
import { supabase } from './servidor'

/** Público: identifica la aplicación ante Google. No es una clave. Sin él no se ofrece la conexión. */
const CLIENTE = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() as string | undefined
export const GOOGLE_ACTIVO = Boolean(CLIENTE)

/** Solo permite crear calendarios propios de la aplicación y usar esos: no da acceso a los demás. */
const PERMISO = 'https://www.googleapis.com/auth/calendar.app.created'

interface Respuesta { access_token?: string; expires_in?: number | string; error?: string }
interface Oauth {
  initTokenClient: (o: { client_id: string; scope: string; callback: (r: Respuesta) => void; error_callback: (e: { type?: string }) => void }) => { requestAccessToken: () => void }
  hasGrantedAllScopes: (r: Respuesta, permiso: string) => boolean
  revoke: (token: string, hecho: (r: { successful?: boolean }) => void) => void
}
const oauth = () => (window as unknown as { google?: { accounts?: { oauth2?: Oauth } } }).google?.accounts?.oauth2

export type MotivoGoogle = 'cancelado' | 'ventana' | 'permiso' | 'caducado' | 'limite' | 'tarde' | 'otro'
export class ErrorGoogle extends Error {
  constructor(readonly motivo: MotivoGoogle) {
    super(motivo)
  }
}

// El permiso dura en torno a una hora y solo vive en memoria: no se guarda en el navegador ni en la base de datos.
let permiso: { token: string; hasta: number } | null = null
export const conectado = () => Boolean(permiso && permiso.hasta > Date.now())
supabase.auth.onAuthStateChange((suceso) => {
  if (suceso === 'SIGNED_OUT') permiso = null
})

let carga: Promise<void> | null = null
/** Hay que llamarla antes de `conectar`: si se carga al pulsar, el navegador puede bloquear la ventana. */
export function prepararGoogle() {
  carga ??= new Promise<void>((bien, mal) => {
    const guion = document.createElement('script')
    guion.src = 'https://accounts.google.com/gsi/client'
    guion.onload = () => bien()
    guion.onerror = () => {
      carga = null
      guion.remove()
      mal(new ErrorGoogle('otro'))
    }
    document.head.append(guion)
  })
  return carga
}

export const conectar = () =>
  new Promise<void>((bien, mal) => {
    const google = oauth()
    if (!google || !CLIENTE) return mal(new ErrorGoogle('otro'))
    google
      .initTokenClient({
        client_id: CLIENTE,
        scope: PERMISO,
        callback: (r) => {
          if (r.error || !r.access_token) return mal(new ErrorGoogle(r.error === 'access_denied' ? 'cancelado' : 'otro'))
          if (!google.hasGrantedAllScopes(r, PERMISO)) return mal(new ErrorGoogle('permiso'))
          permiso = { token: r.access_token, hasta: Date.now() + (Number(r.expires_in) || 3600) * 1000 - 60_000 }
          bien()
        },
        error_callback: (e) => mal(new ErrorGoogle(e.type === 'popup_failed_to_open' ? 'ventana' : e.type === 'popup_closed' ? 'cancelado' : 'otro')),
      })
      .requestAccessToken()
  })

/** Retira el permiso en Google. Devuelve falso si Google no lo confirma. */
export function desconectar() {
  const token = permiso?.token
  permiso = null
  const google = oauth()
  if (!token || !google) return Promise.resolve(false)
  return new Promise<boolean>((bien) => {
    setTimeout(() => bien(false), 8000)
    google.revoke(token, (r) => bien(Boolean(r.successful)))
  })
}

const LIMITE = 20_000
/** Ni `fetch` ni la sesión caducan solos: sin límite, un paso sin respuesta bloquearía también los siguientes envíos. */
function conLimite<T>(hacer: (señal: AbortSignal) => Promise<T>) {
  const control = new AbortController()
  let reloj: ReturnType<typeof setTimeout>
  const limite = new Promise<never>((_, mal) => {
    reloj = setTimeout(() => {
      mal(new ErrorGoogle('tarde'))
      control.abort()
    }, LIMITE)
  })
  return Promise.race([hacer(control.signal), limite]).finally(() => clearTimeout(reloj))
}

const pedir: Pedir = (metodo, ruta, cuerpo) => conLimite(async (signal) => {
  if (!conectado()) throw new ErrorGoogle('caducado')
  const r = await fetch(`https://www.googleapis.com/calendar/v3${ruta}`, {
    method: metodo,
    signal,
    headers: { Authorization: `Bearer ${permiso!.token}`, ...(cuerpo && { 'Content-Type': 'application/json' }) },
    body: cuerpo && JSON.stringify(cuerpo),
  })
  if (r.ok) return r.status === 204 ? null : r.json()
  if (r.status === 401) {
    permiso = null
    throw new ErrorGoogle('caducado')
  }
  const texto = await r.text()
  if (r.status === 429 || /rateLimitExceeded|quotaExceeded/i.test(texto)) throw new ErrorGoogle('limite')
  throw new FalloGoogle(r.status)
})

let cola: Promise<unknown> = Promise.resolve()
/** De una en una: dos a la vez podrían crear dos calendarios. */
export function enviarTareas(eventos: Evento[]) {
  const turno = cola.then(async () => {
    const { data } = await conLimite(() => supabase.auth.getSession())
    if (!data.session) throw new ErrorGoogle('caducado')
    // Por usuario de LexFlow: en un ordenador compartido, uno no debe vaciar el calendario de otro.
    const clave = `lexflow-google-${data.session.user.id}`
    const guardado = localStorage.getItem(clave)
    const calendario = await prepararCalendario(pedir, guardado)
    if (calendario !== guardado) localStorage.setItem(clave, calendario)
    return sincronizar(pedir, calendario, eventos)
  })
  cola = turno.catch(() => {})
  return turno
}
