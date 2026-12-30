import { citaContiene, localizarCita } from './citas'
import { ETIQUETAS, fechaCorta, mostrarValor } from './formato'
import type { Novedad } from './novedades'
import { comprobar } from './redaccion'
import type { CampoFicha, Documento, Expediente } from './tipos'

export type TipoFuente = 'documento' | 'actuacion' | 'tarea' | 'requerido' | 'ficha'

/** En la ficha, `id` es el nombre del campo. Solo los documentos llevan cita. */
export interface FuentePropuesta { tipo: TipoFuente; id: string; cita: string }
export interface FrasePropuesta { texto: string; fuentes: FuentePropuesta[] }

/** Lo que devolvió la IA, sin comprobar. No se enseña nunca tal cual. */
export interface ResultadoPuesta {
  resumen: FrasePropuesta[]
  hechos: (FrasePropuesta & { fecha: string })[]
  contradicciones: FrasePropuesta[]
  tareas: { titulo: string; motivo: string; fuentes: FuentePropuesta[] }[]
  /** Documentos leídos que no cabían en la petición. */
  omitidos: string[]
  anotacionesOmitidas: number
}

/** La calcula el código: un porcentaje dicho por la IA parece preciso y no lo es. */
export type Confianza = 'comprobado' | 'anotado' | 'varias' | 'deduccion'

export interface FuenteValida { texto: string; destino: string; cita: string }
export interface Frase { texto: string; confianza: Confianza; fuentes: FuenteValida[] }
export interface Hecho extends Frase { fecha: string; novedad: Novedad & { tipo: 'actuacion' }; anadido: boolean }
export interface TareaSugerida extends Frase { titulo: string; anadida: boolean }

export interface Puesta {
  resumen: Frase[]
  hechos: Hecho[]
  contradicciones: Frase[]
  tareas: TareaSugerida[]
  /** Propuestas que no han pasado la comprobación. Se dice cuántas son. */
  descartadas: number
  sinLeer: Documento[]
  omitidos: Documento[]
  anotacionesOmitidas: number
}

interface Apoyo extends FuenteValida { documento: string | null; contenido: string }

const llano = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const FICHA: Record<string, string> = { ...ETIQUETAS, asuntoVencimiento: 'Qué vence', fase: 'Fase' }

/** Una cita de dos letras existe en cualquier documento y no prueba nada. */
const CITA_MINIMA = 8

function buscarFuente(e: Expediente, f: FuentePropuesta): Apoyo | null {
  const ruta = `/expedientes/${e.id}`
  if (f.tipo === 'documento') {
    const d = e.documentos.find((x) => x.id === f.id)
    const u = d && f.cita.replace(/[^\p{L}\d]/gu, '').length >= CITA_MINIMA ? localizarCita(d.paginas, f.cita) : null
    if (!d || !u) return null
    return { texto: `${d.titulo}, pág.\u00a0${u.pagina + 1}`, destino: `${ruta}/documentos/${d.id}?cita=${encodeURIComponent(f.cita)}`, cita: f.cita, documento: d.id, contenido: [f.cita, d.titulo, d.fecha].join('\n') }
  }
  const anotado = (texto: string, ancla: string, contenido: (string | null)[]): Apoyo => ({ texto, destino: `#${ancla}`, cita: '', documento: null, contenido: contenido.filter(Boolean).join('\n') })
  if (f.tipo === 'actuacion') {
    const a = e.actuaciones.find((x) => x.id === f.id)
    return a ? anotado(`Cronología, ${fechaCorta(a.fecha)}`, 'cronologia', [a.fecha, a.texto]) : null
  }
  if (f.tipo === 'tarea') {
    const t = e.tareas.find((x) => x.id === f.id)
    return t ? anotado(`Tarea: ${t.titulo}`, 'tareas', [t.titulo, t.vence]) : null
  }
  if (f.tipo === 'requerido') {
    const r = e.requeridos.find((x) => x.id === f.id)
    return r ? anotado(`Documentación: ${r.nombre}`, 'documentacion', [r.nombre, r.solicitadoEl]) : null
  }
  const nombre = Object.hasOwn(FICHA, f.id) && f.id !== 'tarea' ? FICHA[f.id] : undefined
  const valor = f.id === 'fase' ? e.fase : f.id === 'asuntoVencimiento' ? e.asuntoVencimiento : e.ficha[f.id as CampoFicha]
  if (!nombre || !valor) return null
  return anotado(`Ficha: ${nombre}`, 'ficha', [valor, f.id in e.ficha ? mostrarValor(f.id as CampoFicha, valor) : null])
}

/** «Tres de marzo»: `comprobar` solo reconoce los días escritos con cifras. */
const DIA_EN_LETRA = /(?<!\p{L})(primero|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|dieci\p{L}+|veint\p{L}+|treinta(\s+y\s+uno)?)\s+de\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|sep?tiembre|octubre|noviembre|diciembre)/giu

/** Todas las palabras del expediente, para detectar nombres inventados. */
const palabrasDe = (e: Expediente) => new Set(llano([
  e.titulo, e.cliente.nombre, e.materia, e.fase, e.responsable, e.asuntoVencimiento, ...Object.values(e.ficha), ...Object.values(FICHA),
  ...e.documentos.flatMap((d) => [d.titulo, d.tipo, ...d.paginas.flat()]), ...e.actuaciones.map((a) => a.texto), ...e.tareas.map((t) => t.titulo), ...e.requeridos.map((r) => r.nombre),
].join('\n')).match(/[\p{L}'-]+/gu))

/** Comprueba cada propuesta con el expediente actual. La que falla se descarta entera: una frase a medias engaña más que un hueco. */
export function comprobarPuesta(e: Expediente, r: ResultadoPuesta, hoy: string): Puesta {
  const conocidas = palabrasDe(e)
  let descartadas = 0

  const apoyar = (texto: string, propuestas: FuentePropuesta[]): { frase: Frase; apoyos: Apoyo[] } | null => {
    // `comprobar` respeta lo que va entre corchetes: aquí no puede haber nada que se libre de la comprobación.
    const limpio = texto.replace(/[[\]]/g, ' ').replace(/\s+/g, ' ').trim()
    const apoyos: Apoyo[] = []
    for (const f of propuestas) {
      const a = buscarFuente(e, f)
      if (!a) return null
      if (!apoyos.some((x) => x.destino === a.destino && x.texto === a.texto)) apoyos.push(a)
    }
    if (!limpio || !apoyos.length) return null
    const origen = [e.referencia, e.titulo, e.cliente.nombre, ...apoyos.map((a) => a.contenido)].join('\n')
    const { quitados, nombres } = comprobar(limpio, origen)
    if (quitados.length || nombres.some((n) => n.split(/\s+/).some((p) => !conocidas.has(llano(p))))) return null
    if ((limpio.match(DIA_EN_LETRA) ?? []).some((f) => !llano(origen).includes(llano(f)))) return null
    const documentos = new Set(apoyos.map((a) => a.documento))
    const confianza = documentos.size > 1 || (apoyos.length > 1 && documentos.has(null)) ? 'varias' : documentos.has(null) ? 'anotado' : 'comprobado'
    return { frase: { texto: limpio, confianza, fuentes: apoyos.map(({ texto: t, destino, cita }) => ({ texto: t, destino, cita })) }, apoyos }
  }

  const reunir = <T extends object, S extends { texto: string }>(lista: T[], convertir: (x: T) => S | null) => {
    const validas: S[] = []
    for (const x of lista) {
      const v = convertir(x)
      if (!v) descartadas++
      else if (!validas.some((y) => llano(y.texto) === llano(v.texto))) validas.push(v)
    }
    return validas
  }

  const resumen = reunir(r.resumen, (x) => apoyar(x.texto, x.fuentes)?.frase ?? null)

  const hechos = reunir(r.hechos, (x): Hecho | null => {
    // La fecha debe estar escrita en la cita, y la cronología solo recoge lo que ya ha pasado.
    const prueba = x.fuentes.find((f) => f.tipo === 'documento' && citaContiene({ campo: 'fechaLimite', valor: x.fecha, cita: f.cita }))
    if (!prueba || x.fecha > hoy || x.fuentes.some((f) => f.tipo !== 'documento')) return null
    const a = apoyar(x.texto, x.fuentes)
    if (!a) return null
    const origen = a.apoyos.find((y) => y.cita === prueba.cita)
    if (!origen) return null
    const novedad = { tipo: 'actuacion' as const, clase: 'Según documento', texto: `${a.frase.texto} (${origen.texto.replace('\u00a0', ' ')})`, fecha: x.fecha }
    return { ...a.frase, fecha: x.fecha, novedad, anadido: e.actuaciones.some((y) => y.fecha === x.fecha && y.texto === `${novedad.clase}: ${novedad.texto}`) }
  }).sort((a, b) => a.fecha.localeCompare(b.fecha))

  const contradicciones = reunir(r.contradicciones, (x): Frase | null => {
    const a = apoyar(x.texto, x.fuentes)
    // Hace falta más de una fuente para que algo se contradiga.
    return a && a.frase.fuentes.length > 1 ? { ...a.frase, confianza: 'deduccion' } : null
  })

  const tareas = reunir(r.tareas, (x): TareaSugerida | null => {
    const titulo = apoyar(x.titulo, x.fuentes), motivo = apoyar(x.motivo, x.fuentes)
    if (!titulo || !motivo || titulo.frase.texto.length > 300) return null
    const t = titulo.frase.texto
    // Al añadirla se puede retocar el texto: entonces no se reconoce y se vuelve a ofrecer.
    return { ...motivo.frase, confianza: 'deduccion', titulo: t, anadida: e.tareas.some((y) => llano(y.titulo) === llano(t)) }
  })

  return {
    resumen, hechos, contradicciones, tareas, descartadas,
    sinLeer: e.documentos.filter((d) => !d.paginas.length),
    omitidos: e.documentos.filter((d) => r.omitidos.includes(d.id)),
    anotacionesOmitidas: r.anotacionesOmitidas,
  }
}
