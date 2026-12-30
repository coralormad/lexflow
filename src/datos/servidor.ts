import { createClient, FunctionsHttpError } from '@supabase/supabase-js'
import type { Hueco } from '../dominio/cita'
import type { Consulta } from '../dominio/consulta'
import type { PropuestaRecepcion } from '../dominio/recepcion'
import type { ResultadoPuesta } from '../dominio/puesta'
import type { Cliente, Expediente } from '../dominio/tipos'

export interface Datos {
  despacho: string
  usuario: string | null
  clientes: Cliente[]
  expedientes: Expediente[]
  consultas: Consulta[]
}

/** La clave publicable puede verse en el navegador: los datos los protegen los permisos de la base de datos. */
export const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY)

/** Los que siguen a `otro` son de la lectura con IA. */
export type MotivoFallo = 'conflicto' | 'repetido' | 'ocupada' | 'limite' | 'otro' | 'sin_clave' | 'sin_texto' | 'largo' | 'ilegible' | 'ia'
const DE_LECTURA: string[] = ['conflicto', 'limite', 'sin_clave', 'sin_texto', 'largo', 'ilegible', 'ia']

export class Fallo extends Error {
  constructor(readonly motivo: MotivoFallo, detalle: string) {
    super(detalle)
  }
}

const MOTIVOS: Record<string, MotivoFallo> = { LX409: 'conflicto', LX410: 'ocupada', LX429: 'limite', '23505': 'repetido' }

async function llamar<T>(funcion: string, valores?: object): Promise<T> {
  const { data, error } = await supabase.rpc(funcion, valores)
  if (error) throw new Fallo(MOTIVOS[error.code] ?? 'otro', error.message)
  return data as T
}

export const cargar = () => llamar<Datos>('cargar_datos')
export const guardarCliente = (c: Cliente) => llamar<void>('guardar_cliente', { c })
export const guardarExpediente = (e: Expediente, clienteNuevo: Cliente | null = null, consulta: string | null = null) =>
  llamar<Pick<Expediente, 'referencia' | 'version'>>('guardar_expediente', { e, cliente_nuevo: clienteNuevo, consulta })
export const enviarConsulta = ({ cita, ...c }: Omit<Consulta, 'id' | 'fecha' | 'cita'> & { cita: Hueco | null }) =>
  llamar<void>('enviar_consulta', { ...c, cita_fecha: cita?.fecha ?? null, cita_hora: cita?.hora ?? null })
export const huecosLibres = () => llamar<Hueco[]>('huecos_libres')
export const responderCita = (consulta: string, aceptar: boolean) => llamar<void>('responder_cita', { consulta, aceptar })

export async function archivarConsulta(id: string) {
  const { error } = await supabase.from('consultas').update({ estado: 'archivada' }).eq('id', id)
  if (error) throw new Fallo('otro', error.message)
}

const almacen = supabase.storage.from('documentos')

export async function subirArchivo(ruta: string, archivo: File, mime: string) {
  // Se rehace el archivo con el formato comprobado: el que indica el navegador puede faltar o no coincidir.
  const { error } = await almacen.upload(ruta, new File([archivo], 'archivo', { type: mime }), { contentType: mime })
  if (error) throw new Fallo('otro', error.message)
}

/** La función del servidor que habla con Google. Devuelve el motivo si no ha podido. */
export async function llamarGoogle<T>(cuerpo: object): Promise<{ datos: T } | { motivo: string }> {
  const { data, error } = await supabase.functions.invoke('google-calendar', { body: cuerpo })
  if (!error) return { datos: data as T }
  const { motivo } = error instanceof FunctionsHttpError ? await (error.context as Response).json().catch(() => ({})) : {}
  return { motivo: String(motivo ?? 'otro') }
}
export const googleConectado = () => llamar<boolean>('google_conectado')
export const guardarCalendarioGoogle = (calendario: string) => llamar<void>('guardar_calendario_google', { calendario })

/** Necesita una clave de Claude con saldo. Sin ella, la pantalla avisa y no ofrece leer. */
export const LECTURA_ACTIVA = import.meta.env.VITE_LECTURA_IA === 'si'

/** Lee el documento en el servidor, que guarda el texto y las propuestas. */
export async function leerDocumento(documento: string) {
  const { error } = await supabase.functions.invoke(import.meta.env.VITE_FUNCION_LECTURA || 'leer-documento', { body: { documento } })
  if (!error) return
  const { motivo } = error instanceof FunctionsHttpError ? await (error.context as Response).json().catch(() => ({})) : {}
  throw new Fallo(DE_LECTURA.includes(motivo) ? motivo : 'otro', error.message)
}

/** Usa la misma clave de Claude que la lectura. Se enciende aparte. */
export const CORREO_IA_ACTIVO = import.meta.env.VITE_CORREO_IA === 'si'

/** Devuelve una propuesta sin guardarla. */
export async function escribirCorreo(expediente: string, peticion: { proposito: string; indicacion: string; actual: string }) {
  const { data, error } = await supabase.functions.invoke('escribir-correo', { body: { expediente, ...peticion } })
  if (!error) return data as { asunto: string; cuerpo: string }
  const { motivo } = error instanceof FunctionsHttpError ? await (error.context as Response).json().catch(() => ({})) : {}
  throw new Fallo(DE_LECTURA.includes(motivo) ? motivo : 'otro', error.message)
}

/** Usa la misma clave de Claude que la lectura. Se enciende aparte. */
export const PUESTA_ACTIVA = import.meta.env.VITE_PUESTA_IA === 'si'

/** `vigente` es falso si el expediente ha cambiado desde que se pidió. */
export interface PuestaGuardada { resultado: ResultadoPuesta; fecha: string; autor: string | null; vigente: boolean }
export const verPuesta = (expediente: string) => llamar<PuestaGuardada | null>('ver_puesta', { expediente })

/** El servidor guarda el resultado; después se pide con `verPuesta`. */
export async function ponerAlDia(expediente: string) {
  const { error } = await supabase.functions.invoke('poner-al-dia', { body: { expediente } })
  if (!error) return
  const { motivo } = error instanceof FunctionsHttpError ? await (error.context as Response).json().catch(() => ({})) : {}
  throw new Fallo(DE_LECTURA.includes(motivo) ? motivo : 'otro', error.message)
}

/** La única IA de la web pública. Tiene su propia clave y su propio límite. */
export const RECEPCION_ACTIVA = import.meta.env.VITE_RECEPCION_IA === 'si'

/** Lee el relato y propone. No guarda nada. Si falla por lo que sea, el asistente sigue con su guion. */
export async function leerRelato(consulta: { asunto: string; respuestas: { pregunta: string; respuesta: string }[]; relato: string }, senal: AbortSignal) {
  const { data, error } = await supabase.functions.invoke('recepcion', { body: consulta, signal: senal })
  if (error) throw new Fallo('ia', error.message)
  return data as PropuestaRecepcion
}

export async function enlaceArchivo(ruta: string) {
  const { data, error } = await almacen.createSignedUrl(ruta, 60)
  if (error) throw new Fallo('otro', error.message)
  return data.signedUrl
}
