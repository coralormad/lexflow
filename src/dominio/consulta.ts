import { textoCita, type Cita } from './cita'
import { actuacion } from './gestion'
import { fraseDelRelato, SENALES, type TipoSenal } from './senales'
import type { Cliente, Expediente } from './tipos'

/** Preguntas, documentos y resumen de la primera consulta. Todo son reglas. Lo que añade la IA se comprueba en `recepcion.ts`. */

export interface Opcion {
  valor: string
  /** La respuesta exige que un abogado lo vea cuanto antes. */
  urge?: string
}

export interface Pregunta {
  id: string
  texto: string
  opciones: Opcion[]
}

export interface DocumentoUtil {
  id: string
  nombre: string
  /** Qué ayuda a demostrar. */
  sirve: string
}

export interface Asunto {
  id: string
  nombre: string
  area: string
  titulo: string
  preguntas: Pregunta[]
  documentos: DocumentoUtil[]
  mientras: string[]
}

const op = (...valores: (string | Opcion)[]): Opcion[] => valores.map((v) => (typeof v === 'string' ? { valor: v } : v))

export const ASUNTOS: Asunto[] = [
  {
    id: 'denuncia',
    nombre: 'Quiero denunciar algo',
    area: 'Penal',
    titulo: 'Denuncia',
    preguntas: [
      { id: 'peligro', texto: '¿Usted u otra persona corre peligro ahora mismo?', opciones: op({ valor: 'Sí', urge: 'Indica que hay una persona en peligro' }, 'No') },
      { id: 'hecho', texto: '¿Qué ha ocurrido?', opciones: op('Una estafa o un engaño', 'Amenazas o agresión', 'Un robo o daños', 'Otra cosa') },
      { id: 'cuando', texto: '¿Cuándo ocurrió?', opciones: op('En los últimos días', 'Hace semanas o meses', 'Hace más de un año', 'Sigue ocurriendo') },
      { id: 'autor', texto: '¿Sabe quién lo hizo?', opciones: op('Sí', 'Lo sospecho', 'No') },
      { id: 'denunciado', texto: '¿Lo ha denunciado ya?', opciones: op('Sí', 'Todavía no') },
    ],
    documentos: [
      { id: 'mensajes', nombre: 'Mensajes, correos o llamadas', sirve: 'Muestran qué se dijo, quién y cuándo.' },
      { id: 'pagos', nombre: 'Justificantes de pago o movimientos del banco', sirve: 'Acreditan el dinero entregado o perdido.' },
      { id: 'imagenes', nombre: 'Fotografías o vídeos', sirve: 'Permiten ver los daños o el lugar.' },
      { id: 'medico', nombre: 'Informe médico, si hubo lesiones', sirve: 'Deja constancia de las lesiones y de su fecha.' },
      { id: 'testigos', nombre: 'Nombre y contacto de testigos', sirve: 'Podrían confirmar lo ocurrido.' },
      { id: 'denuncia', nombre: 'Copia de la denuncia, si ya la puso', sirve: 'Es el punto de partida del caso.' },
    ],
    mientras: ['No borre mensajes ni cambie de teléfono sin guardar una copia.', 'Apunte hoy fechas, lugares y nombres, mientras los recuerda bien.'],
  },
  {
    id: 'laboral',
    nombre: 'Me han despedido o tengo un problema en el trabajo',
    area: 'Laboral',
    titulo: 'Conflicto laboral',
    preguntas: [
      { id: 'hecho', texto: '¿Qué ha pasado?', opciones: op({ valor: 'Me han despedido', urge: 'Despido: comprobar cuanto antes el plazo para reclamar' }, { valor: 'Me han sancionado', urge: 'Sanción: comprobar cuanto antes el plazo para reclamar' }, 'No me pagan', 'Otro problema') },
      { id: 'cuando', texto: '¿Cuándo ocurrió?', opciones: op('Esta semana', 'Este mes', 'Hace más de un mes', 'Sigue ocurriendo') },
      { id: 'escrito', texto: '¿Se lo comunicaron por escrito?', opciones: op('Sí', 'No, de palabra', 'No me han comunicado nada') },
      { id: 'firma', texto: '¿Ha firmado algún documento de la empresa?', opciones: op('Sí', 'Sí, como no conforme', 'No') },
    ],
    documentos: [
      { id: 'carta', nombre: 'Carta de despido o sanción', sirve: 'Contiene los motivos y las fechas.' },
      { id: 'contrato', nombre: 'Contrato de trabajo', sirve: 'Fija la antigüedad, el puesto y la jornada.' },
      { id: 'nominas', nombre: 'Últimas doce nóminas', sirve: 'Sirven para calcular las cantidades.' },
      { id: 'vida', nombre: 'Informe de vida laboral', sirve: 'Acredita los periodos trabajados.' },
      { id: 'mensajes', nombre: 'Correos o mensajes con la empresa', sirve: 'Muestran cómo se produjo el conflicto.' },
    ],
    mientras: ['No espere a tener todos los papeles: en estos asuntos los plazos pueden ser muy cortos.', 'No firme nada que no entienda antes de hablar con un abogado.'],
  },
  {
    id: 'impago',
    nombre: 'Me deben dinero o han incumplido un contrato',
    area: 'Civil',
    titulo: 'Reclamación por incumplimiento',
    preguntas: [
      { id: 'quien', texto: '¿Quién ha incumplido?', opciones: op('Una empresa', 'Un particular', 'Una administración') },
      { id: 'acuerdo', texto: '¿Cómo llegaron al acuerdo?', opciones: op('Contrato firmado', 'Presupuesto o correos', 'De palabra') },
      { id: 'importe', texto: '¿Cuánto está en juego, más o menos?', opciones: op('Menos de 2.000 €', 'Entre 2.000 y 15.000 €', 'Más de 15.000 €', 'No lo sé') },
      { id: 'reclamado', texto: '¿Lo ha reclamado por escrito?', opciones: op('Sí, y no responde', 'Sí, y se niega', 'Todavía no') },
      { id: 'juzgado', texto: '¿Ha recibido algo del juzgado?', opciones: op({ valor: 'Sí', urge: 'Ha recibido una comunicación judicial' }, 'No') },
    ],
    documentos: [
      { id: 'contrato', nombre: 'Contrato, presupuesto o pedido', sirve: 'Demuestra qué se acordó.' },
      { id: 'facturas', nombre: 'Facturas', sirve: 'Concretan la cantidad que se debe.' },
      { id: 'pagos', nombre: 'Justificantes de pago', sirve: 'Muestran qué se pagó y qué falta.' },
      { id: 'mensajes', nombre: 'Correos o mensajes con la otra parte', sirve: 'Pueden recoger el acuerdo o reconocer la deuda.' },
      { id: 'reclamacion', nombre: 'Reclamación enviada, si existe', sirve: 'Prueba que intentó resolverlo antes.' },
    ],
    mientras: ['Procure que las conversaciones importantes queden por escrito.', 'No acepte una quita ni firme un finiquito sin consultarlo.'],
  },
  {
    id: 'familia',
    nombre: 'Separación, hijos o pensiones',
    area: 'Familia',
    titulo: 'Asunto de familia',
    preguntas: [
      { id: 'peligro', texto: '¿Usted o sus hijos corren peligro ahora mismo?', opciones: op({ valor: 'Sí', urge: 'Indica que hay una persona en peligro' }, 'No') },
      { id: 'hecho', texto: '¿Qué necesita?', opciones: op('Separarme o divorciarme', 'Custodia o visitas', 'Pensión impagada', 'Cambiar un convenio') },
      { id: 'hijos', texto: '¿Hay hijos menores?', opciones: op('Sí', 'No') },
      { id: 'acuerdo', texto: '¿Hay acuerdo con la otra persona?', opciones: op('Sí', 'En parte', 'No') },
      { id: 'juzgado', texto: '¿Hay una sentencia o un procedimiento abierto?', opciones: op('Sí, una sentencia', { valor: 'Sí, un procedimiento abierto', urge: 'Hay un procedimiento judicial abierto' }, 'No') },
    ],
    documentos: [
      { id: 'libro', nombre: 'Certificado de matrimonio o libro de familia', sirve: 'Acredita el vínculo y los hijos.' },
      { id: 'sentencia', nombre: 'Sentencia o convenio anterior, si existe', sirve: 'Marca lo que ya está decidido.' },
      { id: 'ingresos', nombre: 'Nóminas o declaración de la renta', sirve: 'Permiten valorar las pensiones.' },
      { id: 'gastos', nombre: 'Gastos de los hijos y de la vivienda', sirve: 'Muestran las necesidades reales.' },
    ],
    mientras: ['Deje a los hijos al margen de las conversaciones difíciles.', 'No se comprometa por escrito a nada definitivo sin consultarlo.'],
  },
  {
    id: 'herencia',
    nombre: 'Una herencia',
    area: 'Sucesiones',
    titulo: 'Herencia',
    preguntas: [
      { id: 'fallecido', texto: '¿Ha fallecido ya la persona?', opciones: op({ valor: 'Sí, hace poco', urge: 'Fallecimiento reciente: revisar los plazos fiscales' }, 'Sí, hace más de medio año', 'No, quiero preparar mi testamento') },
      { id: 'testamento', texto: '¿Hay testamento?', opciones: op('Sí', 'No', 'No lo sé') },
      { id: 'herederos', texto: '¿Hay acuerdo entre los herederos?', opciones: op('Sí', 'No', 'Soy la única persona heredera', 'No procede') },
      { id: 'deudas', texto: '¿Puede haber deudas?', opciones: op('Sí', 'No', 'No lo sé') },
    ],
    documentos: [
      { id: 'defuncion', nombre: 'Certificado de defunción', sirve: 'Es necesario para iniciar los trámites.' },
      { id: 'voluntades', nombre: 'Certificado de últimas voluntades', sirve: 'Indica si hubo testamento y ante qué notario.' },
      { id: 'testamento', nombre: 'Copia del testamento, si existe', sirve: 'Recoge la voluntad de la persona fallecida.' },
      { id: 'bienes', nombre: 'Escrituras y datos de cuentas', sirve: 'Permiten hacer el inventario.' },
    ],
    mientras: ['No acepte la herencia ni disponga de los bienes sin saber si hay deudas.'],
  },
  {
    id: 'vivienda',
    nombre: 'Mi vivienda, un alquiler o la comunidad',
    area: 'Inmobiliario',
    titulo: 'Asunto inmobiliario',
    preguntas: [
      { id: 'papel', texto: '¿Cuál es su situación?', opciones: op('Soy propietario o propietaria', 'Vivo de alquiler', 'Estoy comprando o vendiendo', 'Es de la comunidad') },
      { id: 'hecho', texto: '¿Qué ocurre?', opciones: op('No se paga el alquiler', 'Daños o defectos', 'No me devuelven un dinero', 'Otro problema') },
      { id: 'escrito', texto: '¿Hay un contrato o una escritura?', opciones: op('Sí', 'No', 'No lo encuentro') },
      { id: 'juzgado', texto: '¿Ha recibido algo del juzgado?', opciones: op({ valor: 'Sí', urge: 'Ha recibido una comunicación judicial' }, 'No') },
    ],
    documentos: [
      { id: 'contrato', nombre: 'Contrato de alquiler, arras o escritura', sirve: 'Recoge los derechos de cada parte.' },
      { id: 'pagos', nombre: 'Recibos o transferencias', sirve: 'Acreditan lo pagado y lo pendiente.' },
      { id: 'imagenes', nombre: 'Fotografías de los daños', sirve: 'Muestran el estado de la vivienda.' },
      { id: 'mensajes', nombre: 'Mensajes con la otra parte', sirve: 'Muestran los avisos y las respuestas.' },
    ],
    mientras: ['Fotografíe los daños antes de repararlos, si puede hacerlo sin riesgo.', 'No deje de pagar ni cambie una cerradura sin consultarlo.'],
  },
  {
    id: 'otro',
    nombre: 'Otra cosa o no lo tengo claro',
    area: 'Por determinar',
    titulo: 'Consulta general',
    preguntas: [
      { id: 'quien', texto: '¿Para quién es la consulta?', opciones: op('Para mí', 'Para un familiar', 'Para mi empresa') },
      { id: 'juzgado', texto: '¿Ha recibido una carta del juzgado o de una administración?', opciones: op({ valor: 'Sí', urge: 'Ha recibido una comunicación oficial' }, 'No') },
    ],
    documentos: [
      { id: 'carta', nombre: 'Cartas o notificaciones recibidas', sirve: 'Indican qué se pide y para cuándo.' },
      { id: 'contrato', nombre: 'Contratos relacionados', sirve: 'Ayudan a entender la situación.' },
      { id: 'mensajes', nombre: 'Correos o mensajes', sirve: 'Muestran cómo ha ocurrido todo.' },
    ],
    mientras: ['Guarde los sobres y anote el día en que recibió cada carta.'],
  },
]

export interface Consulta {
  id: string
  fecha: string
  asunto: string
  respuestas: Record<string, string>
  relato: string
  /** Documentos que el cliente dice tener. El resto le faltan. */
  tiene: string[]
  nombre: string
  email: string
  cita: Cita | null
}

export const asuntoDe = (id: string) => ASUNTOS.find((a) => a.id === id) ?? ASUNTOS.at(-1)!

export const correoValido = (texto: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(texto.trim())

/** Lo que se añade al guion viaja con las respuestas, con un nombre que ninguna pregunta usa. */
const DE_IA = 'ia:'
const DE_SENAL = 'senal:'
const DE_ANTES = 'antes:'
const PERSONA = 'persona'
export const PIDE_PERSONA = 'Prefiero que me atienda una persona.'

export interface Anadido {
  /** Pregunta de la IA y lo que contestó el cliente. */
  extras: Record<string, string>
  senales: { tipo: TipoSenal; frase: string }[]
  persona: boolean
}

export const anadir = (respuestas: Record<string, string>, { extras, senales, persona }: Anadido): Record<string, string> => ({
  ...respuestas,
  ...Object.fromEntries(Object.entries(extras).flatMap(([p, r]) => (r.trim() ? [[DE_IA + p, r.trim()]] : []))),
  ...Object.fromEntries(senales.map((s) => [DE_SENAL + s.tipo, s.frase])),
  ...(persona ? { [PERSONA]: 'Sí' } : {}),
})

/** Al cambiar de tema porque lo sugiere la IA se conservan las respuestas que indican urgencia: la IA nunca quita una. */
export function urgentes(idAsunto: string, respuestas: Record<string, string>): Record<string, string> {
  const suyas = asuntoDe(idAsunto).preguntas.filter((p) => p.opciones.some((o) => o.urge && o.valor === respuestas[p.id]))
  return {
    ...Object.fromEntries(Object.entries(respuestas).filter(([id]) => id.startsWith(DE_ANTES))),
    ...Object.fromEntries(suyas.map((p) => [`${DE_ANTES}${idAsunto}:${p.id}`, respuestas[p.id]!])),
  }
}

export const hayPeligro = (respuestas: Record<string, string>) =>
  Object.entries(respuestas).some(([id, valor]) => valor === 'Sí' && (id === 'peligro' || (id.startsWith(DE_ANTES) && id.endsWith(':peligro'))))

export interface Resumen {
  titulo: string
  area: string
  /** Las de las reglas primero y después las que vio la IA. */
  urgencias: string[]
  /** Frase del relato en la que se apoya cada urgencia vista por la IA. */
  frases: Record<string, string>
  persona: boolean
  hechos: { pregunta: string; respuesta: string; deIA?: boolean }[]
  relato: string
  tiene: DocumentoUtil[]
  faltan: DocumentoUtil[]
}

/** El mismo resumen que revisa el cliente es el que recibe el abogado. */
export function resumir(c: Pick<Consulta, 'asunto' | 'respuestas' | 'relato' | 'tiene'>): Resumen {
  const asunto = asuntoDe(c.asunto)
  const urgencias: string[] = []
  const hechos = asunto.preguntas.map((p) => {
    const respuesta = c.respuestas[p.id]
    const urge = p.opciones.find((o) => o.valor === respuesta)?.urge
    if (urge) urgencias.push(urge)
    return { pregunta: p.texto, respuesta: respuesta ?? 'Sin responder' }
  })
  for (const [id, valor] of Object.entries(c.respuestas).filter(([k]) => k.startsWith(DE_ANTES))) {
    const [, anterior, pregunta] = id.split(':')
    const urge = asuntoDe(anterior!).preguntas.find((p) => p.id === pregunta)?.opciones.find((o) => o.valor === valor)?.urge
    if (urge && !urgencias.includes(urge)) urgencias.push(urge)
  }
  const frases: Record<string, string> = {}
  for (const [tipo, s] of Object.entries(SENALES)) {
    // Se comprueba otra vez: lo que llega de la web lo puede haber escrito cualquiera.
    const frase = fraseDelRelato(c.relato, c.respuestas[DE_SENAL + tipo] ?? '')
    if (frase && !urgencias.some((u) => s.regla?.test(u))) frases[s.texto] = frase
  }
  const extras = Object.entries(c.respuestas).filter(([id]) => id.startsWith(DE_IA)).map(([id, respuesta]) => ({ pregunta: id.slice(DE_IA.length), respuesta, deIA: true }))
  return {
    titulo: asunto.titulo,
    area: asunto.area,
    urgencias: [...urgencias, ...Object.keys(frases)],
    frases,
    persona: c.respuestas[PERSONA] === 'Sí',
    hechos: [...hechos, ...extras],
    relato: c.relato.trim(),
    tiene: asunto.documentos.filter((d) => c.tiene.includes(d.id)),
    faltan: asunto.documentos.filter((d) => !c.tiene.includes(d.id)),
  }
}

const lista = (docs: DocumentoUtil[]) => docs.map((d) => `- ${d.nombre}`).join('\n')

/** Convierte la consulta en expediente. Nada se da por recibido: el cliente solo ha dicho qué tiene. */
export function abrirExpediente(c: Consulta, cliente: Cliente, hoy: string, responsable: string): Expediente {
  const r = resumir(c)
  const cita = c.cita?.estado === 'confirmada' ? c.cita : null
  const partes = [
    r.tiene.length ? `Nos dijo que ya tiene estos documentos. ¿Puede enviárnoslos?\n${lista(r.tiene)}` : '',
    r.faltan.length ? `Si existen y puede conseguirlos, también nos ayudarían:\n${lista(r.faltan)}` : '',
  ].filter(Boolean)
  return {
    id: crypto.randomUUID(),
    referencia: '',
    version: 0,
    titulo: r.titulo,
    cliente,
    materia: r.area,
    fase: 'Estudio',
    estado: 'abierto',
    responsable,
    ficha: { cuantia: null, organo: null, contrario: null, procurador: null, fechaLimite: null },
    asuntoVencimiento: null,
    requeridos: [...r.tiene, ...r.faltan].map((d) => ({ id: crypto.randomUUID(), nombre: d.nombre, recibido: false, solicitadoEl: null })),
    documentos: [],
    tareas: [
      ...r.urgencias.map((u) => ({ id: crypto.randomUUID(), titulo: u, vence: hoy, hecha: false })),
      // Sin el nombre: el título puede acabar en Google Calendar.
      ...(cita ? [{ id: crypto.randomUUID(), titulo: `Cita con el cliente a las ${cita.hora}`, vence: cita.fecha, hecha: false }] : []),
    ],
    actuaciones: [
      actuacion(hoy, 'Expediente abierto a partir de la consulta web'),
      ...(cita ? [actuacion(hoy, `Cita confirmada: ${textoCita(cita)}`)] : []),
      actuacion(c.fecha, `Respuestas del cliente. ${r.persona ? 'Pide que le atienda una persona. ' : ''}${r.hechos.map((h) => `${h.pregunta} ${h.respuesta}.`).join(' ')}`),
      actuacion(c.fecha, `Relato del cliente: «${r.relato}»`),
    ],
    borrador: {
      asunto: 'Documentación para su consulta',
      texto: `Hola, ${c.nombre}:\n\nHemos leído su consulta y vamos a estudiarla.\n\n${partes.join('\n\n')}\n\nSi no tiene alguno, no se preocupe: díganoslo y buscaremos otra forma.\n\nUn saludo,\n${responsable}`,
      aprobado: false,
    },
  }
}
