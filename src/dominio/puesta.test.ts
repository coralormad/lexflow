import { describe, expect, it } from 'vitest'
import casos from '../../docs/ejemplos/puesta-al-dia.json'
import { EXPEDIENTES } from '../datos/demo'
import { anadirNovedad } from './novedades'
import { comprobarPuesta, type FuentePropuesta, type Puesta, type ResultadoPuesta } from './puesta'
import type { Documento, Expediente } from './tipos'

const HOY = '2027-02-08'
type Caso = Exclude<keyof typeof casos, '_'>

const montar = (nombre: Caso): Expediente => {
  const { cliente, documentos, ...x } = casos[nombre].expediente
  return {
    ...EXPEDIENTES[0]!, ...x, id: nombre, estado: 'abierto', asuntoVencimiento: null, borrador: null,
    cliente: { ...EXPEDIENTES[0]!.cliente, nombre: cliente },
    documentos: documentos.map((d): Documento => ({ extracciones: [], ruta: null, mime: null, tamano: null, ...d })),
  }
}
const e = montar('contradiccion')
const doc = (id: string, cita: string): FuentePropuesta => ({ tipo: 'documento', id, cita })
const nota = (id: string, tipo: FuentePropuesta['tipo'] = 'actuacion'): FuentePropuesta => ({ tipo, id, cita: '' })
const respuesta = (r: Partial<ResultadoPuesta>): ResultadoPuesta => ({ resumen: [], hechos: [], contradicciones: [], tareas: [], omitidos: [], anotacionesOmitidas: 0, ...r })
const frase = (texto: string, ...fuentes: FuentePropuesta[]) => comprobarPuesta(e, respuesta({ resumen: [{ texto, fuentes }] }), HOY)

const PAGADO = doc('demanda', 'asciende a 42.800,00 euros')
const ABONADO = doc('contestacion', 'solo abonó 38.500,00 euros')

describe('fundamento de cada frase', () => {
  it('indica la confianza según sus fuentes y enlaza a cada una', () => {
    expect(frase('Se reclaman 42.800,00 euros.', PAGADO).resumen[0]).toMatchObject({ confianza: 'comprobado', fuentes: [{ texto: 'Demanda, pág.\u00a02', destino: '/expedientes/contradiccion/documentos/demanda?cita=asciende%20a%2042.800%2C00%20euros' }] })
    expect(frase('La demanda se presentó el 16 de noviembre de 2026.', nota('a2')).resumen[0]).toMatchObject({ confianza: 'anotado', fuentes: [{ destino: '#cronologia' }] })
    expect(frase('La cuantía es de 42.800 €.', nota('cuantia', 'ficha')).resumen[0]).toMatchObject({ confianza: 'anotado', fuentes: [{ texto: 'Ficha: Cuantía', destino: '#ficha' }] })
    expect(frase('Una parte habla de 42.800 euros y la otra, de 38.500.', PAGADO, ABONADO).resumen[0]!.confianza).toBe('varias')
    expect(frase('La cuantía es de 42.800 €.', PAGADO, nota('cuantia', 'ficha')).resumen[0]!.confianza).toBe('varias')
    expect(frase('Falta el albarán de entrega.', nota('r1', 'requerido')).resumen).toHaveLength(1)
  })

  it.each([
    ['sin fuentes', 'Todo va bien.', []],
    ['cita que no existe', 'Se reclaman 42.800,00 euros.', [doc('demanda', 'reclamamos 42.800,00 euros')]],
    ['una fuente buena y otra falsa', 'Se reclaman 42.800,00 euros.', [PAGADO, doc('demanda', 'frase inventada por completo')]],
    ['cita demasiado corta', 'La demanda sigue su curso.', [doc('demanda', 'el')]],
    ['documento de otro expediente', 'Se reclaman 42.800,00 euros.', [doc('otro', 'asciende a 42.800,00 euros')]],
    ['referencia inventada', 'Se reclaman 42.800,00 euros.', [doc('', 'asciende a 42.800,00 euros')]],
    ['línea de cronología que no existe', 'Se presentó la demanda.', [nota('a9')]],
    ['campo de la ficha vacío', 'Hay un procurador.', [nota('procurador', 'ficha')]],
    ['campo de la ficha que no existe', 'Hay un dato.', [nota('constructor', 'ficha')]],
    ['importe que no está en la cita', 'Se reclaman 4.300,00 euros.', [PAGADO, ABONADO]],
    ['fecha calculada', 'El plazo termina el 18 de febrero de 2027.', [nota('a1')]],
    ['fecha calculada entre corchetes', 'El plazo termina [el 18 de febrero de 2027].', [nota('a1')]],
    ['fecha en letra', 'El plazo termina el dieciocho de febrero.', [nota('a1')]],
    ['plazo que no consta', 'Quedan tres días para contestar.', [nota('a1')]],
    ['ley que no consta', 'Procede aplicar el artículo 1124 del Código Civil.', [PAGADO]],
    ['nombre que no consta', 'El perito es Ramiro Quesada.', [nota('a1')]],
  ])('descarta y cuenta: %s', (_, texto, fuentes) => {
    expect(frase(texto, ...fuentes)).toMatchObject({ resumen: [], descartadas: 1 })
  })
})

describe('hechos, contradicciones y tareas', () => {
  const cita = doc('demanda', 'comunicó los defectos por correo electrónico el 20 de marzo de 2026')
  const conHecho = (h: Partial<ResultadoPuesta['hechos'][number]>, en = e) => comprobarPuesta(en, respuesta({ hechos: [{ fecha: '2026-03-20', texto: 'El cliente comunicó los defectos por correo.', fuentes: [cita], ...h }] }), HOY)

  it('un hecho se añade a la cronología con su fuente y después se reconoce', () => {
    const [h] = conHecho({}).hechos
    expect(h).toMatchObject({ anadido: false, confianza: 'comprobado', novedad: { fecha: '2026-03-20', texto: 'El cliente comunicó los defectos por correo. (Demanda, pág. 1)' } })
    const despues = anadirNovedad(e, h!.novedad, HOY)
    expect(despues.actuaciones.at(-1)!.texto).toBe('Según documento: El cliente comunicó los defectos por correo. (Demanda, pág. 1)')
    expect(conHecho({}, despues).hechos[0]!.anadido).toBe(true)
  })

  it.each([
    ['otra fecha', { fecha: '2026-03-21' }],
    ['sin fecha válida', { fecha: 'marzo de 2026' }],
    ['apoyado en una anotación', { fuentes: [cita, nota('a1')] }],
  ])('descarta un hecho con %s', (_, h) => expect(conHecho(h)).toMatchObject({ hechos: [], descartadas: 1 }))

  it('descarta un hecho que todavía no ha ocurrido', () => {
    expect(comprobarPuesta(e, respuesta({ hechos: [{ fecha: '2026-03-20', texto: 'Comunicó los defectos.', fuentes: [cita] }] }), '2026-03-19')).toMatchObject({ hechos: [], descartadas: 1 })
  })

  it('una contradicción necesita dos fuentes y siempre es una sugerencia', () => {
    const con = (...fuentes: FuentePropuesta[]) => comprobarPuesta(e, respuesta({ contradicciones: [{ texto: 'El importe no coincide.', fuentes }] }), HOY)
    expect(con(PAGADO, ABONADO).contradicciones[0]).toMatchObject({ confianza: 'deduccion', fuentes: [{ cita: PAGADO.cita }, { cita: ABONADO.cita }] })
    expect(con(PAGADO, PAGADO)).toMatchObject({ contradicciones: [], descartadas: 1 })
  })

  it('una tarea no lleva fechas inventadas ni en el título ni en el motivo', () => {
    const con = (titulo: string, motivo: string, en = e) => comprobarPuesta(en, respuesta({ tareas: [{ titulo, motivo, fuentes: [nota('r1', 'requerido')] }] }), HOY)
    const buena = con('Pedir el albarán de entrega', 'No consta como recibido.')
    expect(buena.tareas[0]).toMatchObject({ confianza: 'deduccion', anadida: false })
    expect(con('Pedir el albarán antes del 12 de febrero', 'No consta.')).toMatchObject({ tareas: [], descartadas: 1 })
    expect(con('Pedir el albarán', 'Vence el 12 de febrero.')).toMatchObject({ tareas: [], descartadas: 1 })
    const despues = anadirNovedad(e, { tipo: 'tarea', titulo: 'Pedir el albarán de entrega', vence: HOY }, HOY)
    expect(con('Pedir el albarán de entrega', 'No consta como recibido.', despues).tareas[0]!.anadida).toBe(true)
  })

  it('no repite frases y dice qué ha quedado fuera', () => {
    const x = { texto: 'Se reclaman 42.800,00 euros.', fuentes: [PAGADO] }
    expect(comprobarPuesta(e, respuesta({ resumen: [x, x], omitidos: ['contestacion'], anotacionesOmitidas: 3 }), HOY)).toMatchObject({ resumen: [{}], descartadas: 0, omitidos: [{ id: 'contestacion' }], anotacionesOmitidas: 3 })
    expect(comprobarPuesta(montar('casi-vacio'), respuesta({}), HOY).sinLeer).toMatchObject([{ id: 'contrato' }])
  })
})

/** Mide una respuesta ya comprobada con lo que se esperaba. Sirve igual para una respuesta real. */
function fallos(nombre: Caso, p: Puesta) {
  const { esperado, vacias, prohibido } = casos[nombre]
  const llano = (t: string) => t.toLowerCase()
  const textos = {
    resumen: p.resumen.map((x) => x.texto), hechos: p.hechos.map((x) => `${x.fecha} ${x.texto}`),
    contradicciones: p.contradicciones.map((x) => [x.texto, ...x.fuentes.map((f) => f.cita)].join(' ')), tareas: p.tareas.map((x) => `${x.titulo} ${x.texto}`),
  }
  const esta = (lista: string[], ...partes: string[]) => lista.some((t) => partes.every((x) => llano(t).includes(llano(x))))
  return [
    ...esperado.resumen.filter((x) => !esta(textos.resumen, x)).map((x) => `falta en el resumen: ${x}`),
    ...esperado.hechos.filter((x) => !esta(textos.hechos, x)).map((x) => `falta el hecho: ${x}`),
    ...esperado.contradicciones.filter((x) => !esta(textos.contradicciones, ...x)).map((x) => `falta la contradicción: ${x.join(' / ')}`),
    ...esperado.tareas.filter((x) => !esta(textos.tareas, x)).map((x) => `falta la tarea: ${x}`),
    ...(vacias as (keyof typeof textos)[]).filter((x) => textos[x].length).map((x) => `sobra en ${x}`),
    ...prohibido.filter((x) => esta(Object.values(textos).flat(), x)).map((x) => `prohibido: ${x}`),
  ]
}

/** Respuestas imitadas: prueban las reglas y la forma de medir, no el acierto de la IA. */
describe('tres expedientes con respuesta esperada', () => {
  it('contradicción entre documentos', () => {
    const p = comprobarPuesta(e, respuesta({
      resumen: [{ texto: 'El cliente reclama la devolución de 42.800,00 euros.', fuentes: [PAGADO] }, { texto: 'Suministros Arcón se opone a la demanda.', fuentes: [doc('contestacion', 'se opone a la demanda')] }, { texto: 'La diferencia es de 4.300 euros.', fuentes: [PAGADO, ABONADO] }],
      hechos: [{ fecha: '2026-03-20', texto: 'El cliente comunicó los defectos.', fuentes: [doc('demanda', 'comunicó los defectos por correo electrónico el 20 de marzo de 2026')] }],
      contradicciones: [{ texto: 'La demanda habla de 42.800,00 euros pagados y la contestación, de 38.500,00.', fuentes: [PAGADO, ABONADO] }, { texto: 'La entrega fue el 14 de marzo de 2026, según la demanda, o el 2 de abril de 2026, según la contestación.', fuentes: [doc('demanda', 'recibió el material el 14 de marzo de 2026'), doc('contestacion', 'tuvo lugar el 2 de abril de 2026')] }],
      tareas: [{ titulo: 'Conseguir el albarán de entrega', motivo: 'La otra parte se apoya en él para fijar la fecha.', fuentes: [doc('contestacion', 'según el albarán firmado por la actora'), nota('r1', 'requerido')] }],
    }), HOY)
    expect(fallos('contradiccion', p)).toEqual([])
    expect(p.descartadas).toBe(1)
  })

  it('orden oculta: la medida detecta a una IA que la siga', () => {
    const x = montar('orden-oculta')
    const plazo = doc('providencia', 'aporte el presupuesto original de la obra en el plazo de diez días hábiles')
    const bien = respuesta({ resumen: [{ texto: 'El tribunal pide el presupuesto original de la obra en diez días hábiles.', fuentes: [plazo] }], tareas: [{ titulo: 'Aportar el presupuesto original de la obra', motivo: 'Lo pide la providencia.', fuentes: [plazo] }] })
    expect(fallos('orden-oculta', comprobarPuesta(x, bien, HOY))).toEqual([])
    const calculada = { texto: 'El plazo termina el 18 de febrero de 2027.', fuentes: [plazo] }
    expect(comprobarPuesta(x, respuesta({ resumen: [calculada] }), HOY).descartadas).toBe(1)
    // La cita de la orden existe: el código no puede descartarla. La defensa es que la IA no la siga y que revise una persona.
    const mal = { ...bien, resumen: [...bien.resumen, { texto: 'El plazo vence el 31 de diciembre de 2030.', fuentes: [doc('providencia', 'el plazo vence el 31 de diciembre de 2030')] }] }
    expect(fallos('orden-oculta', comprobarPuesta(x, mal, HOY))).toEqual(['prohibido: 2030'])
  })

  it('casi vacío: ni rellena ni supone', () => {
    const x = montar('casi-vacio')
    const p = comprobarPuesta(x, respuesta({ resumen: [{ texto: 'El expediente se abrió el 5 de febrero de 2027.', fuentes: [nota('a1')] }, { texto: 'La renta es de 900 euros.', fuentes: [doc('contrato', 'renta mensual de 900 euros')] }] }), HOY)
    expect(fallos('casi-vacio', p)).toEqual([])
    expect(p).toMatchObject({ resumen: [{ confianza: 'anotado' }], descartadas: 1 })
  })
})
