// Guarda la conexión con Google y lleva las citas a su calendario, desde donde Google invita al cliente.
// Los secretos del servidor son GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET. Todo lo demás se hace con los permisos de quien llama.

const PERMISO = 'https://www.googleapis.com/auth/calendar.app.created'
const API = 'https://www.googleapis.com/calendar/v3'
const OAUTH = 'https://oauth2.googleapis.com'

const CABECERAS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

class Aviso extends Error {
  constructor(readonly motivo: string, readonly estado = 422) {
    super(motivo)
  }
}
class FalloGoogle extends Error {
  constructor(readonly estado: number) {
    super(`Google ha respondido ${estado}`)
  }
}

interface Invitacion {
  confirmada: boolean; enviada: boolean; fecha: string; hora: string; nombre: string; email: string
  despacho: string; demostracion: boolean; usuario: string | null; permiso: string | null; calendario: string | null
}
type Llamar = (funcion: string, valores?: object) => Promise<unknown>

const responder = (cuerpo: unknown, status = 200) => Response.json(cuerpo, { status, headers: CABECERAS })
const secretos = () => {
  const id = Deno.env.get('GOOGLE_CLIENT_ID')?.trim(), secreto = Deno.env.get('GOOGLE_CLIENT_SECRET')?.trim()
  if (!id || !secreto) throw new Aviso('sin_configurar', 503)
  return { id, secreto }
}
const conLimite = (url: string, opciones: RequestInit) =>
  fetch(url, { ...opciones, signal: AbortSignal.timeout(12_000) }).catch((e) => {
    console.error(new URL(url).pathname, e?.name)
    throw new Aviso('tarde', 504)
  })

// La clave sale del secreto de Google: sin él, el permiso guardado tampoco serviría para nada.
const clave = async () =>
  crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`lexflow-google:${secretos().secreto}`)), 'AES-GCM', false, ['encrypt', 'decrypt'])
// Atado a su usuario: copiado en la conexión de otra persona, no se descifra.
const opciones = (iv: Uint8Array<ArrayBuffer>, usuario: string) => ({ name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(usuario) })

async function cifrar(texto: string, usuario: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const datos = new Uint8Array(await crypto.subtle.encrypt(opciones(iv, usuario), await clave(), new TextEncoder().encode(texto)))
  return btoa(String.fromCharCode(...iv, ...datos))
}
async function descifrar(guardado: string, usuario: string) {
  const llave = await clave()
  try {
    const todo = Uint8Array.from(atob(guardado), (c) => c.charCodeAt(0))
    return new TextDecoder().decode(await crypto.subtle.decrypt(opciones(todo.slice(0, 12), usuario), llave, todo.slice(12)))
  } catch {
    // Se cambió el secreto de Google: hay que volver a conectar.
    throw new Aviso('caducado', 409)
  }
}

async function pedirPermiso(valores: Record<string, string>) {
  const { id, secreto } = secretos()
  const r = await conLimite(`${OAUTH}/token`, { method: 'POST', body: new URLSearchParams({ client_id: id, client_secret: secreto, ...valores }) })
  const cuerpo = await r.json().catch(() => ({}))
  if (r.ok) return cuerpo as { access_token: string; expires_in: number; refresh_token?: string; scope?: string }
  console.error('Permiso', r.status, cuerpo.error, cuerpo.error_description)
  if (cuerpo.error === 'invalid_grant') throw new Aviso('caducado', 409)
  throw new Aviso(cuerpo.error === 'invalid_client' || cuerpo.error === 'unauthorized_client' ? 'sin_configurar' : 'otro', 502)
}
const renovar = async (permiso: string, usuario: string) => pedirPermiso({ grant_type: 'refresh_token', refresh_token: await descifrar(permiso, usuario) })
const retirar = (token: string) => conLimite(`${OAUTH}/revoke`, { method: 'POST', body: new URLSearchParams({ token }) }).then((r) => r.ok, () => false)

async function conectar(llamar: Llamar, usuario: string, codigo: unknown) {
  if (typeof codigo !== 'string' || !codigo || codigo.length > 1000) throw new Aviso('otro', 400)
  const r = await pedirPermiso({ grant_type: 'authorization_code', code: codigo, redirect_uri: 'postmessage' })
  if (!r.scope?.split(' ').includes(PERMISO)) throw new Aviso('permiso')
  if (!r.refresh_token) {
    // Google solo da el permiso duradero la primera vez. Se retira el anterior para que la próxima vuelva a serlo.
    await retirar(r.access_token)
    throw new Aviso('repetir', 409)
  }
  await llamar('guardar_conexion_google', { permiso: await cifrar(r.refresh_token, usuario) })
  return { conectado: true }
}

/** Al navegador solo llega un permiso de una hora. El duradero no sale de aquí. */
async function permiso(llamar: Llamar) {
  const c = await llamar('conexion_google') as { usuario: string; permiso: string; calendario: string | null } | null
  if (!c) throw new Aviso('sin_conexion', 409)
  try {
    const r = await renovar(c.permiso, c.usuario)
    return { token: r.access_token, segundos: r.expires_in, calendario: c.calendario }
  } catch (e) {
    // Si Google ya no lo admite, no se enseña como conectado.
    if (e instanceof Aviso && e.motivo === 'caducado') await llamar('borrar_conexion_google')
    throw e
  }
}

async function desconectar(llamar: Llamar) {
  const c = await llamar('conexion_google') as { usuario: string; permiso: string } | null
  if (!c) return { retirado: true }
  const token = await descifrar(c.permiso, c.usuario).catch(() => null)
  const retirado = token ? await retirar(token) : false
  await llamar('borrar_conexion_google')
  return { retirado }
}

const masUnaHora = (hora: string) => `${String(Number(hora.slice(0, 2)) + 1).padStart(2, '0')}${hora.slice(2)}`

/** Sin el asunto ni el relato: a Google solo van la hora, el nombre y el correo. */
const evento = (id: string, i: Invitacion) => ({
  id,
  status: 'confirmed',
  summary: `Cita con ${i.despacho}`,
  description: `Primera consulta con el despacho. Si no puede venir, responda a esta invitación.${i.demostracion ? '\n\nDemostración de LexFlow: el despacho es ficticio y nadie le atenderá.' : ''}`,
  start: { dateTime: `${i.fecha}T${i.hora}:00`, timeZone: 'Europe/Madrid' },
  end: { dateTime: `${i.fecha}T${masUnaHora(i.hora)}:00`, timeZone: 'Europe/Madrid' },
  attendees: [{ email: i.email, displayName: i.nombre }],
  guestsCanInviteOthers: false,
  extendedProperties: { private: { lexflow: 'cita' } },
})

/** Deja en Google lo que diga la base de datos. Se puede repetir sin duplicar: el identificador sale de la consulta. */
async function invitar(llamar: Llamar, consulta: unknown, usuario: string) {
  if (!/^[0-9a-f-]{36}$/.test(String(consulta))) throw new Aviso('no_existe', 400)
  const i = await llamar('preparar_invitacion', { consulta }) as Invitacion
  if (i.confirmada === i.enviada) return { invitada: i.enviada }
  if (!i.permiso || !i.usuario) throw new Aviso('sin_conexion', 409)
  const { access_token } = await renovar(i.permiso, i.usuario).catch(async (e) => {
    if (e instanceof Aviso && e.motivo === 'caducado' && i.usuario === usuario) await llamar('borrar_conexion_google')
    throw e
  })

  const google = async (metodo: string, ruta: string, cuerpo?: object) => {
    const r = await conLimite(`${API}${ruta}`, { method: metodo, headers: { authorization: `Bearer ${access_token}`, 'content-type': 'application/json' }, body: cuerpo && JSON.stringify(cuerpo) })
    if (r.ok) return r.status === 204 ? null : await r.json()
    const texto = await r.text()
    if (r.status === 429 || /rateLimitExceeded|quotaExceeded|calendarUsageLimits/i.test(texto)) throw new Aviso('limite', 429)
    throw new FalloGoogle(r.status)
  }
  const es = (e: unknown, ...estados: number[]) => e instanceof FalloGoogle && estados.includes(e.estado)
  const id = `c${String(consulta).replaceAll('-', '')}`
  const eventos = (calendario: string) => `/calendars/${encodeURIComponent(calendario)}/events`

  if (!i.confirmada) {
    let perdida = !i.calendario
    if (i.calendario) {
      try {
        await google('DELETE', `${eventos(i.calendario)}/${id}?sendUpdates=all`)
      } catch (e) {
        // 410: ya estaba borrada, y Google avisó entonces. Si no aparece, es otra cuenta u otro calendario.
        if (es(e, 403, 404)) perdida = true
        else if (!es(e, 410)) throw e
      }
    }
    await llamar('anotar_invitacion', { consulta, enviada: false })
    if (perdida) throw new Aviso('perdida', 409)
    return { invitada: false }
  }

  let calendario = i.calendario
  if (calendario) {
    try {
      await google('GET', `/calendars/${encodeURIComponent(calendario)}`)
    } catch (e) {
      if (!es(e, 403, 404, 410)) throw e
      calendario = null
    }
  }
  if (!calendario) {
    // El cliente ve el nombre del calendario como organizador: por eso no es el de tareas.
    const nuevo = await google('POST', '/calendars', { summary: `Citas de ${i.despacho}`, timeZone: 'Europe/Madrid' })
    calendario = nuevo.id as string
    await llamar('guardar_calendario_google', { calendario, consulta })
  }
  try {
    await google('POST', `${eventos(calendario)}?sendUpdates=all`, evento(id, i))
  } catch (e) {
    if (!es(e, 409)) throw e
    await google('PUT', `${eventos(calendario)}/${id}?sendUpdates=all`, evento(id, i))
  }
  await llamar('anotar_invitacion', { consulta, enviada: true })
  return { invitada: true }
}

/** Solo se lee: quien comprueba la sesión es la base de datos, en la misma petición que guarda. */
function usuarioDe(autorizacion: string) {
  try {
    return String(JSON.parse(atob(autorizacion.split('.')[1].replaceAll('-', '+').replaceAll('_', '/'))).sub)
  } catch {
    throw new Aviso('sin_permiso', 401)
  }
}

Deno.serve(async (peticion) => {
  if (peticion.method === 'OPTIONS') return new Response(null, { headers: CABECERAS })
  try {
    const autorizacion = peticion.headers.get('authorization') ?? ''
    const permisos = { authorization: autorizacion, apikey: peticion.headers.get('apikey') ?? '' }
    const llamar: Llamar = async (funcion, valores = {}) => {
      const r = await conLimite(`${Deno.env.get('SUPABASE_URL')}/rest/v1/rpc/${funcion}`, { method: 'POST', headers: { ...permisos, 'content-type': 'application/json' }, body: JSON.stringify(valores) })
      if (r.ok) return r.status === 204 ? null : await r.json()
      const { code, message } = await r.json().catch(() => ({}))
      if (code === 'LX404') throw new Aviso('no_existe', 404)
      console.error(funcion, r.status, code, message)
      throw new Aviso(r.status === 401 ? 'sin_permiso' : 'otro', r.status === 401 ? 401 : 500)
    }
    const { accion, codigo, consulta } = await peticion.json().catch(() => ({}))
    if (accion === 'conectar') return responder(await conectar(llamar, usuarioDe(autorizacion), codigo))
    if (accion === 'permiso') return responder(await permiso(llamar))
    if (accion === 'desconectar') return responder(await desconectar(llamar))
    if (accion === 'invitar') return responder(await invitar(llamar, consulta, usuarioDe(autorizacion)))
    throw new Aviso('otro', 400)
  } catch (e) {
    if (e instanceof Aviso) return responder({ motivo: e.motivo }, e.estado)
    console.error(e instanceof FalloGoogle ? e.message : e)
    return responder({ motivo: 'otro' }, 502)
  }
})
