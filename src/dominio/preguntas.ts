import { construirAgenda } from './agenda'
import { fechaCorta, mostrarValor } from './formato'
import { plegar } from './gestion'
import { calcularSenales, siguienteActuacion } from './radar'
import { situacion } from './situacion'
import type { CampoFicha, Expediente } from './tipos'

export interface Respuesta {
  titulo: string
  lineas: string[]
  /** Dónde comprobarlo. */
  origen: { texto: string; destino: string }[]
}

export const SUGERENCIAS = ['¿Cómo va?', '¿Qué falta?', '¿Qué vence?', '¿Qué fue lo último?']

const FICHA = { texto: 'Ver en la ficha', destino: '#ficha' }
const CRONOLOGIA = { texto: 'Ver en la cronología', destino: '#cronologia' }
const NECESARIA = { texto: 'Ver la documentación necesaria', destino: '#documentacion' }
const TAREAS = { texto: 'Ver las tareas', destino: '#tareas' }
const DOCUMENTOS = { texto: 'Ver los documentos', destino: '#documentos' }

const lineasFaltan = (e: Expediente) =>
  situacion(e).faltan.map((r) => `${r.nombre}: ${r.solicitadoEl ? `solicitado el ${fechaCorta(r.solicitadoEl)}` : 'sin solicitar'}`)
const lineasTareas = (e: Expediente) => e.tareas.filter((t) => !t.hecha).map((t) => `${t.titulo}: para el ${fechaCorta(t.vence)}`)
const oNada = (lineas: string[], nada: string) => (lineas.length ? lineas : [nada])

const dato = (campo: CampoFicha, titulo: string) => (e: Expediente): Respuesta => ({ titulo, lineas: [mostrarValor(campo, e.ficha[campo])], origen: [FICHA] })

/** Reglas en orden: gana la primera que reconoce la pregunta. */
const REGLAS: [RegExp, (e: Expediente, hoy: string) => Respuesta][] = [
  [/\b(telefono|correo|email|contacto|contactar)\b/, ({ cliente: c }) => ({
    titulo: 'Contacto del cliente',
    lineas: [c.contacto, c.telefono || 'Sin teléfono registrado', c.email || 'Sin correo registrado'],
    origen: [{ texto: 'Ver cliente', destino: `/clientes/${c.id}` }],
  })],
  [/procurador|representacion/, dato('procurador', 'Representación procesal')],
  [/juzgado|tribunal|organo judicial/, dato('organo', 'Órgano judicial')],
  [/contrari|demandad/, dato('contrario', 'Parte contraria')],
  [/cuantia|importe|euros|dinero|\bcuanto\b/, dato('cuantia', 'Cuantía')],
  [/responsable|quien (lo )?lleva/, (e) => ({ titulo: 'Responsable', lineas: [e.responsable], origen: [FICHA] })],
  [/contradic|no coincide/, (e, hoy) => {
    const c = calcularSenales(e, hoy).filter((s) => s.tipo === 'contradiccion')
    return {
      titulo: 'Contradicciones entre documentos y ficha',
      lineas: oNada(c.map((s) => s.evidencia), 'No hay ninguna entre los documentos leídos.'),
      origen: c.flatMap((s) => (s.enlace ? [{ texto: 'Ver en el documento', destino: s.enlace }] : [])),
    }
  }],
  [/tarea/, (e) => ({ titulo: 'Tareas pendientes', lineas: oNada(lineasTareas(e), 'No hay tareas pendientes.'), origen: [TAREAS] })],
  [/pendiente/, (e) => ({
    titulo: 'Lo que está pendiente',
    lineas: oNada([...lineasFaltan(e), ...lineasTareas(e)], 'No faltan documentos ni quedan tareas por hacer.'),
    origen: [NECESARIA, TAREAS],
  })],
  [/\bfalta/, (e) => ({ titulo: 'Documentos que faltan', lineas: oNada(lineasFaltan(e), 'No falta ningún documento de la lista.'), origen: [NECESARIA] })],
  [/\bvenc|\bplazo|fecha limite|agenda/, (e, hoy) => ({
    titulo: 'Vencimientos y tareas con fecha',
    lineas: [
      ...oNada(construirAgenda([e]).map((x) => `${fechaCorta(x.fecha)}: ${x.texto}${x.fecha < hoy ? ' (fecha pasada)' : ''}`), 'No hay ninguna fecha pendiente registrada.'),
      'LexFlow no calcula plazos: solo muestra las fechas registradas.',
    ],
    origen: [FICHA, TAREAS],
  })],
  [/\bultim|novedad|reciente|que ha pasado/, (e) => ({
    titulo: 'Lo último de la cronología',
    lineas: e.actuaciones.slice(0, 3).map((a) => `${fechaCorta(a.fecha)}: ${recortar(a.texto)}`),
    origen: [CRONOLOGIA],
  })],
  [/siguiente|que hago|que (hay|toca|tengo) que hacer|que toca|proximo paso/, (e, hoy) => {
    const accion = e.estado === 'cerrado' ? null : siguienteActuacion(e, calcularSenales(e, hoy))
    return { titulo: 'Siguiente actuación', lineas: [accion?.recomendacion ?? 'Nada urgente: el expediente está al día.'], origen: [] }
  }],
  [/\b(documento|archivo)s?$|que (documento|archivo)s (hay|tenemos)/, (e) => ({
    titulo: 'Documentos del expediente',
    lineas: oNada(e.documentos.map((d) => `${d.titulo}: ${d.tipo.toLowerCase()}, ${fechaCorta(d.fecha)}`), 'Todavía no hay documentos.'),
    origen: [DOCUMENTOS],
  })],
  [/como (va|esta)|\bestado\b|\bfase\b|en que punto|situacion|resum/, (e, hoy) => {
    const { ultima, faltan } = situacion(e)
    const senales = e.estado === 'cerrado' ? [] : calcularSenales(e, hoy)
    return {
      titulo: 'Cómo está el asunto',
      lineas: [
        e.estado === 'cerrado' ? 'El expediente está cerrado.' : `Fase: ${e.fase.toLowerCase()}.`,
        ...(ultima ? [`Lo último, el ${fechaCorta(ultima.fecha)}: ${recortar(ultima.texto)}`] : []),
        ...senales.filter((s) => s.tipo !== 'documentacion').map((s) => `${s.texto}. ${s.evidencia}`),
        faltan.length ? `Faltan documentos: ${faltan.length}.` : 'No falta ningún documento de la lista.',
      ],
      origen: [CRONOLOGIA, NECESARIA],
    }
  }],
]

const LARGO = 240

/** Enseña el trozo donde está la palabra buscada, no siempre el principio. */
export function recortar(texto: string, palabra = '') {
  if (texto.length <= LARGO) return texto
  const desde = palabra ? Math.max(0, plegar(texto).indexOf(palabra) - 80) : 0
  return `${desde ? '…' : ''}${texto.slice(desde, desde + LARGO).trim()}${desde + LARGO < texto.length ? '…' : ''}`
}

const COMUNES = new Set('cuando sobre cual cuales quien quienes donde tiene tenemos este esta estos estas expediente asunto cliente dice dijo dicho sido para como porque algo alguna alguno alguien puede desde hasta esto sabes sabemos hemos habla hablado busca buscar'.split(' '))
const MAXIMO = 5

/** Si ninguna regla reconoce la pregunta, busca sus palabras en el expediente. */
function buscarEnExpediente(pregunta: string, e: Expediente): Respuesta | null {
  const palabras = plegar(pregunta).split(/[^\p{L}\p{N}]+/u).filter((p) => p.length > 3 && !COMUNES.has(p))
  // Sin el final, «presentó» también encuentra «presentada».
  const raices = palabras.map((p) => (p.length > 5 ? p.slice(0, -2) : p))
  if (palabras.length === 0) return null
  const tiene = (t: string) => { const x = plegar(t); return raices.every((p) => x.includes(p)) }
  const trozo = (t: string) => recortar(t, raices[0])
  const hallados = [
    ...e.actuaciones.filter((a) => tiene(a.texto)).map((a) => ({ linea: `${fechaCorta(a.fecha)}: ${trozo(a.texto)}`, origen: CRONOLOGIA })),
    ...e.tareas.filter((t) => tiene(t.titulo)).map((t) => ({ linea: `Tarea ${t.hecha ? 'hecha' : 'pendiente'}: ${t.titulo}`, origen: TAREAS })),
    ...e.requeridos.filter((r) => tiene(r.nombre)).map((r) => ({ linea: `Documento ${r.recibido ? 'recibido' : 'que falta'}: ${r.nombre}`, origen: NECESARIA })),
    ...e.documentos.flatMap((d) => [
      ...(tiene(d.titulo) ? [{ linea: `Documento: ${d.titulo}`, origen: DOCUMENTOS }] : []),
      ...d.paginas.flatMap((parrafos, i) => parrafos.filter(tiene).map((p) => ({
        linea: `${d.titulo}, pág. ${i + 1}: «${trozo(p)}»`, origen: { texto: `Abrir ${recortar(d.titulo).slice(0, 60)}`, destino: `/expedientes/${e.id}/documentos/${d.id}` },
      }))),
    ]),
  ]
  if (hallados.length === 0) return null
  const vistos = hallados.slice(0, MAXIMO)
  const resto = hallados.length - vistos.length
  return {
    titulo: 'Esto es lo que aparece en el expediente',
    lineas: [...vistos.map((h) => h.linea), ...(resto ? [`Y ${resto} ${resto === 1 ? 'coincidencia más' : 'coincidencias más'}.`] : [])],
    origen: vistos.map((h) => h.origen).filter((o, i, todos) => todos.findIndex((x) => x.destino === o.destino) === i),
  }
}

/** Responde solo con lo que hay en el expediente. Nulo si no lo encuentra: no inventa. */
export function responder(pregunta: string, e: Expediente, hoy: string): Respuesta | null {
  const p = plegar(pregunta).replace(/[¿?¡!.]/g, ' ').replace(/\s+/g, ' ').trim()
  if (!p) return null
  const regla = REGLAS.find(([patron]) => patron.test(p))
  return regla ? regla[1](e, hoy) : buscarEnExpediente(pregunta, e)
}
