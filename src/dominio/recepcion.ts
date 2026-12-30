import { ASUNTOS, asuntoDe } from './consulta'
import { plegar } from './gestion'
import { SENALES, fraseDelRelato, type TipoSenal } from './senales'

/** Comprueba lo que propone la IA al leer el relato. Lo que no pasa se descarta: el guion no depende de ella. */

export interface PropuestaRecepcion {
  asunto: string
  preguntas: string[]
  urgencias: { tipo: string; frase: string }[]
  documentos: string[]
  dudas: string[]
}

export interface Recepcion {
  /** Tema que parece encajar mejor. Nulo si no lo sabe. */
  asunto: string | null
  preguntas: string[]
  senales: { tipo: TipoSenal; frase: string }[]
  /** También si la frase no se ha podido comprobar: ante un posible peligro es peor callar. */
  peligro: boolean
  documentos: string[]
  dudas: Duda[]
}

export interface Duda { id: string; pregunta: string; respuesta: string }

/** Respuestas aprobadas por el despacho. La IA elige cuál enseñar; nunca las redacta. */
export const DUDAS: Duda[] = [
  { id: 'coste', pregunta: '¿Cuánto cuesta?', respuesta: 'Recibirá por escrito las opciones y el coste previsto antes de decidir. Este asistente no puede darle un precio.' },
  { id: 'respuesta', pregunta: '¿Cuándo me responderán?', respuesta: 'Un abogado le responderá, como muy tarde, el siguiente día laborable.' },
  { id: 'cita', pregunta: '¿Puedo pedir cita?', respuesta: 'Sí. Enseguida podrá proponer un día y una hora, y el despacho tendrá que confirmarla.' },
  { id: 'privacidad', pregunta: '¿Quién va a leer esto?', respuesta: 'Si marcó la casilla, la IA de Anthropic ya ha leído su relato. El despacho solo lo recibirá si usted confirma el envío. Más detalles en Privacidad.' },
  { id: 'documentos', pregunta: '¿Y si me falta algún documento?', respuesta: 'Puede continuar igualmente. En el siguiente paso solo marcará los que ya tiene.' },
  { id: 'consejo', pregunta: '¿Tengo razón? ¿Qué plazo tengo? ¿Me corresponde algo?', respuesta: 'Eso tiene que valorarlo un abogado. Este asistente no da consejo jurídico. Si cree que hay un plazo, no espere: dígalo en su relato y contacte cuanto antes.' },
]

/** Consejo, valoraciones, leyes y datos personales no caben en una pregunta. */
const VEDADO = /\b(dni|nie|nif|pasaporte|iban|contrasena|pin|tarjeta|cuenta bancaria|telefono|direccion|domicilio|apellidos?|ley(es)?|articulos?|codigo (civil|penal)|jurisprudencia|indemnizacion|probabilidad(es)?|ganar(a|ia)?|deberia|debe usted|conviene|recomiendo|aconsejo|tiene derecho|tiene razon|religion|ideologia|orientacion sexual|sindicat\w*|instruccion(es)?)\b|https?:|www\.|@/
const cifras = (t: string): string[] => t.match(/\d+/g) ?? []

export function preguntaValida(p: string, relato: string) {
  if (p.length < 12 || p.length > 160 || !/^¿[^¿?]+\?$/.test(p)) return false
  // Una cifra que no está en el relato es una suposición.
  const suyas = cifras(relato)
  return !VEDADO.test(plegar(p)) && cifras(p).every((n) => suyas.includes(n))
}

const lista = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const unicos = <T>(v: T[]) => [...new Set(v)]

export function comprobarRecepcion(p: PropuestaRecepcion, relato: string): Recepcion {
  const urgencias = lista(p?.urgencias) as PropuestaRecepcion['urgencias']
  const senales = urgencias.flatMap((u) => {
    const tipo = u?.tipo as TipoSenal
    const frase = Object.hasOwn(SENALES, tipo) ? fraseDelRelato(relato, String(u.frase ?? '')) : null
    return frase ? [{ tipo, frase }] : []
  })
  return {
    asunto: p?.asunto !== 'otro' && ASUNTOS.some((a) => a.id === p?.asunto) ? p.asunto : null,
    preguntas: unicos(lista(p?.preguntas).filter((x): x is string => typeof x === 'string').map((x) => x.trim())).filter((x) => preguntaValida(x, relato)).slice(0, 3),
    senales: senales.filter((s, i) => senales.findIndex((x) => x.tipo === s.tipo) === i).slice(0, 3),
    peligro: urgencias.some((u) => u?.tipo === 'peligro'),
    documentos: unicos(lista(p?.documentos).filter((x): x is string => typeof x === 'string')),
    dudas: DUDAS.filter((d) => lista(p?.dudas).includes(d.id)).slice(0, 3),
  }
}

/** Los documentos no bastan para parar a nadie: se señalan en su propio paso. */
export function hayQueRepasar(r: Recepcion, idAsunto: string) {
  const { sugerido, preguntas } = paraAsunto(r, idAsunto)
  return sugerido !== null || preguntas.length > 0 || r.senales.length > 0 || r.dudas.length > 0
}

/** Lo que cambia según el tema que tenga ahora: puede haberlo corregido. */
export function paraAsunto(r: Recepcion, idAsunto: string) {
  const asunto = asuntoDe(idAsunto)
  const yaHechas = asunto.preguntas.map((p) => plegar(p.texto))
  return {
    sugerido: r.asunto && r.asunto !== asunto.id ? asuntoDe(r.asunto) : null,
    preguntas: r.preguntas.filter((p) => !yaHechas.includes(plegar(p))),
    documentos: asunto.documentos.filter((d) => r.documentos.includes(d.id)).map((d) => d.id),
  }
}
