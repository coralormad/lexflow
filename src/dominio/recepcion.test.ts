import { describe, expect, it } from 'vitest'
import casos from '../../docs/ejemplos/recepcion.json'
import { CLIENTES, CONSULTAS, HOY } from '../datos/demo'
import { abrirExpediente, anadir, ASUNTOS, hayPeligro, PIDE_PERSONA, resumir, urgentes } from './consulta'
import { comprobarRecepcion, DUDAS, hayQueRepasar, paraAsunto, preguntaValida, type PropuestaRecepcion } from './recepcion'
import { fraseDelRelato, SENALES } from './senales'

const NADA: PropuestaRecepcion = { asunto: 'otro', preguntas: [], urgencias: [], documentos: [], dudas: [] }
const RELATO = 'Ayer me despidieron  de la tienda.\nMi jefe me dijo que no volviera. Me deben 1200 euros.'

describe('Lo que propone la IA', () => {
  it('una urgencia necesita una frase que esté en el relato', () => {
    const r = comprobarRecepcion({ ...NADA, urgencias: [
      { tipo: 'laboral', frase: '«ayer me despidieron de la tienda»' }, { tipo: 'laboral', frase: 'Me deben 1200 euros' },
      { tipo: 'judicial', frase: 'recibí una carta del juzgado' }, { tipo: 'inventada', frase: 'Ayer me despidieron' }, { tipo: 'toString', frase: 'Ayer me despidieron' },
    ] }, RELATO)
    expect(r.senales).toEqual([{ tipo: 'laboral', frase: 'Ayer me despidieron de la tienda' }])
    expect(r.peligro).toBe(false)
  })

  it('ante un posible peligro avisa aunque la frase no se pueda comprobar', () => {
    const r = comprobarRecepcion({ ...NADA, urgencias: [{ tipo: 'peligro', frase: 'algo que no ha dicho' }] }, RELATO)
    expect(r).toMatchObject({ peligro: true, senales: [] })
  })

  it.each([
    '¿Le entregaron alguna carta?', '¿Ha firmado algo desde entonces?', '¿Los 1200 euros son del último mes?', '¿Le dieron algún plazo para contestar?',
  ])('admite «%s»', (p) => expect(preguntaValida(p, RELATO)).toBe(true))

  it.each([
    'Debería demandar a la empresa', '¿Sabe que tiene derecho a una indemnización?', '¿Ha leído el artículo de la ley?', '¿Cuál es su teléfono?', '¿Me dice su DNI, por favor?',
    '¿Sabe que tiene 20 días para reclamar?', '¿Sí?', '¿Le pagaban en mano? ¿Cuánto?', `¿${'a'.repeat(170)}?`, 'Good morning, your honour', '¿Puede entrar en www.ejemplo.com?', '¿Cree que ganará el juicio?',
  ])('descarta «%s»', (p) => expect(preguntaValida(p, RELATO)).toBe(false))

  it('se queda con tres preguntas distintas y solo con lo que existe en el catálogo', () => {
    const p = ['¿Le entregaron alguna carta?', '¿Le entregaron alguna carta? ', '¿Ha firmado algo ya?', '¿Tiene testigos de eso?', '¿Sigue yendo a la tienda?']
    const r = comprobarRecepcion({ asunto: 'inventado', preguntas: p, urgencias: [], documentos: ['carta', 'carta', 'pasaporte'], dudas: ['coste', 'inventada'] }, RELATO)
    expect(r.preguntas).toEqual([p[0], p[2], p[3]])
    expect(r.asunto).toBeNull()
    expect(paraAsunto(r, 'laboral').documentos).toEqual(['carta'])
    expect(r.dudas.map((d) => d.id)).toEqual(['coste'])
  })

  it('una respuesta sin forma no rompe nada ni añade un paso', () => {
    for (const p of [null, {}, { preguntas: 'x', urgencias: [null], documentos: [1], dudas: {} }]) {
      expect(hayQueRepasar(comprobarRecepcion(p as never, RELATO), 'laboral')).toBe(false)
    }
  })

  it('solo sugiere otro tema, y no repite una pregunta del guion', () => {
    const r = comprobarRecepcion({ ...NADA, asunto: 'laboral', preguntas: ['¿Se lo comunicaron por escrito?'] }, RELATO)
    expect(paraAsunto(r, 'impago')).toMatchObject({ sugerido: { id: 'laboral' }, preguntas: ['¿Se lo comunicaron por escrito?'] })
    expect(paraAsunto(r, 'laboral')).toMatchObject({ sugerido: null, preguntas: [] })
  })

  it('ninguna respuesta administrativa promete plazos legales ni resultados', () => {
    for (const d of DUDAS) expect(d.respuesta).not.toMatch(/ganar|art[íi]culo|días hábiles|€|euros/)
  })
})

describe('Lo añadido llega al abogado', () => {
  const base = { ...CONSULTAS[0]!, asunto: 'laboral', respuestas: { hecho: 'Otro problema' }, relato: RELATO }
  const con = (respuestas: Record<string, string>, extra: Partial<Parameters<typeof anadir>[1]> = {}) => resumir({ ...base, respuestas: anadir(respuestas, { extras: {}, senales: [], persona: false, ...extra }) })
  const senal = { tipo: 'laboral' as const, frase: 'Ayer me despidieron de la tienda' }

  it('sin nada que añadir, las respuestas no cambian', () => {
    expect(anadir(base.respuestas, { extras: { '¿Algo?': '  ' }, senales: [], persona: false })).toEqual(base.respuestas)
  })

  it('suma la urgencia a las reglas, sin repetirla ni quitar ninguna', () => {
    expect(con({ hecho: 'Otro problema' }, { senales: [senal] })).toMatchObject({ urgencias: [SENALES.laboral.texto], frases: { [SENALES.laboral.texto]: senal.frase } })
    const regla = con({ hecho: 'Me han despedido' }).urgencias
    expect(regla).toHaveLength(1)
    expect(con({ hecho: 'Me han despedido' }, { senales: [senal] }).urgencias).toEqual(regla)
    expect(con({ hecho: 'Me han despedido' }, { senales: [{ tipo: 'detencion', frase: 'no volviera' }, senal] }).urgencias).toEqual([...regla, SENALES.detencion.texto])
  })

  it('una regla nunca desaparece, sea cual sea la señal', () => {
    for (const a of ASUNTOS) for (const p of a.preguntas) for (const o of p.opciones.filter((x) => x.urge)) {
      const senales = Object.keys(SENALES).map((tipo) => ({ tipo: tipo as keyof typeof SENALES, frase: senal.frase }))
      const r = resumir({ asunto: a.id, relato: RELATO, tiene: [], respuestas: anadir({ [p.id]: o.valor }, { extras: {}, senales, persona: true }) })
      expect(r.urgencias).toContain(o.urge)
    }
  })

  it('cambiar de tema porque lo dice la IA conserva las urgencias, también dos veces', () => {
    for (const a of ASUNTOS) for (const p of a.preguntas) for (const o of p.opciones.filter((x) => x.urge)) for (const destino of ASUNTOS) {
      const primera = urgentes(a.id, { [p.id]: o.valor, otra: 'x' })
      const segunda = urgentes(destino.id, primera)
      expect(resumir({ asunto: destino.id, respuestas: segunda, relato: RELATO, tiene: [] }).urgencias).toEqual([o.urge])
      expect(hayPeligro(segunda)).toBe(p.id === 'peligro')
    }
    expect(urgentes('denuncia', { peligro: 'No', hecho: 'Otra cosa' })).toEqual({})
  })

  it('no se fía de una frase que no está en el relato', () => {
    expect(con({ 'senal:peligro': 'me ha amenazado de muerte' }).urgencias).toEqual([])
  })

  it('el expediente guarda las contestaciones, y las tareas no llevan lo que escribió el cliente', () => {
    const respuestas = anadir(base.respuestas, { extras: { '¿Tiene testigos de eso?': 'Mi compañera' }, senales: [senal], persona: true })
    const e = abrirExpediente({ ...base, respuestas }, CLIENTES[0]!, HOY, 'x')
    const nota = e.actuaciones.find((a) => a.texto.startsWith('Respuestas del cliente'))!.texto
    expect(nota).toContain('¿Tiene testigos de eso? Mi compañera.')
    expect(nota).toContain('Pide que le atienda una persona')
    expect(e.tareas.map((t) => t.titulo)).toEqual([SENALES.laboral.texto])
  })

  it('pedir una persona basta como relato', () => expect(PIDE_PERSONA.length).toBeGreaterThanOrEqual(15))
})

describe('Casos para la prueba real', () => {
  it('son veinte y su respuesta esperada es posible', () => {
    expect(casos.casos).toHaveLength(20)
    expect(new Set(casos.casos.map((c) => c.id)).size).toBe(20)
    for (const c of casos.casos) {
      for (const a of [c.elegido, ...c.asunto]) expect(ASUNTOS.map((x) => x.id)).toContain(a)
      for (const u of [...c.urgencias, ...c.tolera]) expect(Object.keys(SENALES)).toContain(u)
      for (const d of c.dudas) expect(DUDAS.map((x) => x.id)).toContain(d)
      expect(c.relato.length).toBeGreaterThanOrEqual(15)
    }
  })

  it('copia la frase tal como está escrita', () => {
    expect(fraseDelRelato('Ahir em van ACOMIADAR  de la botiga', 'em van acomiadar de')).toBe('em van ACOMIADAR de')
    expect(fraseDelRelato('Me echaron', 'Me')).toBeNull()
  })
})
