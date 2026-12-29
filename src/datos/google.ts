import { FalloGoogle, prepararCalendario, sincronizar, type Evento, type Pedir } from '../dominio/google'
import { googleConectado, guardarCalendarioGoogle, llamarGoogle, supabase } from './servidor'

/** Público: identifica la aplicación ante Google. No es una clave. Sin él no se ofrece la conexión. */
const CLIENTE = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() as string | undefined
export const GOOGLE_ACTIVO = Boolean(CLIENTE)

/** Solo permite crear calendarios propios de la aplicación y usar esos: no da acceso a los demás. */
const PERMISO = 'https://www.googleapis.com/auth/calendar.app.created'

interface Respuesta { code?: string; error?: string }
interface Oauth {
  initCodeClient: (o: { client_id: string; scope: string; ux_mode: 'popup'; callback: (r: Respuesta) => void; error_callback: (e: { type?: string }) => void }) => { requestCode: () => void }
  hasGrantedAllScopes: (r: Respuesta, permiso: string) => boolean
}
const oauth = () => (window as unknown as { google?: { accounts?: { oauth2?: Oauth } } }).google?.accounts?.oauth2

const MOTIVOS = ['cancelado', 'ventana', 'permiso', 'caducado', 'limite', 'tarde', 'repetir', 'sin_conexion', 'sin_configurar', 'perdida', 'otro'] as const
export type MotivoGoogle = (typeof MOTIVOS)[number]
export class ErrorGoogle extends Error {
  constructor(readonly motivo: MotivoGoogle) {
    super(motivo)
  }
}

// La conexión se guarda en el servidor. Aquí solo hay un permiso de una hora, en memoria, que se renueva solo.
let permiso: { token: string; hasta: number; calendario: string | null } | null = null
/** Indefinido mientras no se ha preguntado al servidor. */
let conexion: boolean | undefined
const oyentes = new Set<() => void>()
function anotar(nueva: boolean | undefined) {
  if (!nueva) permiso = null
  conexion = nueva
  for (const avisar of oyentes) avisar()
}
/** Con las tareas, las citas y la Agenda abiertas a la vez, todas ven lo mismo. */
export const conexionGoogle = {
  leer: () => conexion,
  escuchar: (avisar: () => void) => {
    oyentes.add(avisar)
    if (GOOGLE_ACTIVO && conexion === undefined) googleConectado().then(anotar, () => anotar(false))
    return () => void oyentes.delete(avisar)
  },
}
supabase.auth.onAuthStateChange((suceso) => {
  if (suceso === 'SIGNED_OUT') anotar(undefined)
})

async function llamarServidor<T>(cuerpo: object) {
  const r = await conLimite(() => llamarGoogle<T>(cuerpo), 45_000)
  if ('datos' in r) return r.datos
  if (r.motivo === 'caducado' || r.motivo === 'sin_conexion') anotar(await googleConectado().catch(() => false))
  throw new ErrorGoogle(MOTIVOS.find((m) => m === r.motivo) ?? 'otro')
}

/** Lleva la cita al calendario del despacho, o la quita. Google avisa al cliente. Devuelve si la invitación queda en pie. */
export const enviarInvitacion = async (consulta: string) => (await llamarServidor<{ invitada: boolean }>({ accion: 'invitar', consulta })).invitada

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

/** Google devuelve un código de un solo uso, que el servidor cambia por el permiso duradero. */
const pedirCodigo = () =>
  new Promise<string>((bien, mal) => {
    const google = oauth()
    if (!google || !CLIENTE) return mal(new ErrorGoogle('otro'))
    google
      .initCodeClient({
        client_id: CLIENTE,
        scope: PERMISO,
        ux_mode: 'popup',
        callback: (r) => {
          if (r.error || !r.code) return mal(new ErrorGoogle(r.error === 'access_denied' ? 'cancelado' : 'otro'))
          if (!google.hasGrantedAllScopes(r, PERMISO)) return mal(new ErrorGoogle('permiso'))
          bien(r.code)
        },
        error_callback: (e) => mal(new ErrorGoogle(e.type === 'popup_failed_to_open' ? 'ventana' : e.type === 'popup_closed' ? 'cancelado' : 'otro')),
      })
      .requestCode()
  })

export async function conectar() {
  await llamarServidor({ accion: 'conectar', codigo: await pedirCodigo() })
  anotar(true)
}

/** Borra la conexión guardada y retira el permiso en Google. Devuelve falso si Google no lo confirma. */
export async function desconectar() {
  const { retirado } = await llamarServidor<{ retirado: boolean }>({ accion: 'desconectar' })
  anotar(false)
  return retirado
}

async function conPermiso() {
  if (permiso && permiso.hasta > Date.now()) return permiso
  const r = await llamarServidor<{ token: string; segundos: number; calendario: string | null }>({ accion: 'permiso' })
  permiso = { token: r.token, hasta: Date.now() + (r.segundos || 3600) * 1000 - 60_000, calendario: r.calendario }
  return permiso
}

const LIMITE = 20_000
/** Ni `fetch` ni la sesión caducan solos: sin límite, un paso sin respuesta bloquearía también los siguientes envíos. */
function conLimite<T>(hacer: (señal: AbortSignal) => Promise<T>, plazo = LIMITE) {
  const control = new AbortController()
  let reloj: ReturnType<typeof setTimeout>
  const limite = new Promise<never>((_, mal) => {
    reloj = setTimeout(() => {
      mal(new ErrorGoogle('tarde'))
      control.abort()
    }, plazo)
  })
  return Promise.race([hacer(control.signal), limite]).finally(() => clearTimeout(reloj))
}

const pedir: Pedir = (metodo, ruta, cuerpo) => conLimite(async (signal) => {
  const { token } = await conPermiso()
  const r = await fetch(`https://www.googleapis.com/calendar/v3${ruta}`, {
    method: metodo,
    signal,
    headers: { Authorization: `Bearer ${token}`, ...(cuerpo && { 'Content-Type': 'application/json' }) },
    body: cuerpo && JSON.stringify(cuerpo),
  })
  if (r.ok) return r.status === 204 ? null : r.json()
  if (r.status === 401) {
    // La próxima vez se pide otro; si Google ya no lo admite, el servidor lo dirá.
    permiso = null
    throw new ErrorGoogle('otro')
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
    if (!data.session) throw new ErrorGoogle('otro')
    const actual = await conLimite(conPermiso)
    // Antes lo recordaba cada navegador: se aprovecha ese calendario para no crear otro.
    const clave = `lexflow-google-${data.session.user.id}`
    const calendario = await prepararCalendario(pedir, actual.calendario ?? localStorage.getItem(clave))
    if (calendario !== actual.calendario) {
      await conLimite(() => guardarCalendarioGoogle(calendario))
      actual.calendario = calendario
    }
    localStorage.removeItem(clave)
    return sincronizar(pedir, calendario, eventos)
  })
  cola = turno.catch(() => {})
  return turno
}
