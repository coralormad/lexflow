import { describe, expect, it } from 'vitest'
import { EXPEDIENTES, HOY } from '../datos/demo'
import { citaContiene, contrastar, localizarCita } from './citas'
import { leerValor, mostrarValor } from './formato'
import { calcularSenales, construirRadar, siguienteActuacion } from './radar'
import type { Expediente } from './tipos'

const caso = (i = 0): Expediente => structuredClone(EXPEDIENTES[i]!)
const tipos = (e: Expediente, hoy = HOY) => calcularSenales(e, hoy).map((s) => s.tipo)

describe('Radar', () => {
  it('ordena por prioridad y deja sin señales los expedientes al día', () => {
    const radar = construirRadar(EXPEDIENTES, HOY)
    expect(radar.map((r) => r.expediente.referencia)).toEqual(['2026/0012', '2026/0031', '2025/0147', '2026/0044'])
    expect(radar.map((r) => r.prioridad)).toEqual([10, 4, 2, 0])
  })

  it('avisa del vencimiento a 7 días, no a 8, y también si ya pasó', () => {
    expect(tipos(caso(), '2027-02-05')).toContain('vencimiento')
    expect(tipos(caso(), '2027-02-04')).not.toContain('vencimiento')
    expect(calcularSenales(caso(), '2027-02-13')[0]?.texto).toBe('Venció hace 1 día')
  })

  it('avisa de inactividad a los 30 días, no a los 29', () => {
    expect(tipos(caso(2), '2027-01-21')).toContain('inactividad')
    expect(tipos(caso(2), '2027-01-20')).not.toContain('inactividad')
  })

  it('avisa de la tarea que vence hoy sin llamarla atrasada, y calla si es de mañana o está hecha', () => {
    const e = caso(1)
    e.tareas[0]!.vence = HOY
    expect(calcularSenales(e, HOY).find((s) => s.tipo === 'tarea')?.texto).toMatch(/^Tarea para hoy/)
    e.tareas[0]!.vence = '2027-02-09'
    expect(tipos(e)).not.toContain('tarea')
    e.tareas[0]!.vence = '2027-01-01'
    e.tareas[0]!.hecha = true
    expect(tipos(e)).not.toContain('tarea')
  })

  it('retira la contradicción al resolverla y nunca la crea con una cita sin verificar', () => {
    const e = caso()
    expect(tipos(e)).toContain('contradiccion')
    e.documentos[0]!.extracciones[0]!.estado = 'descartada'
    expect(tipos(e)).not.toContain('contradiccion')
    e.documentos[0]!.extracciones[0] = { id: 'x', campo: 'cuantia', valor: '1.00', cita: 'inventada', estado: 'pendiente' }
    expect(tipos(e)).not.toContain('contradiccion')
  })

  it('propone solicitar documentación y, una vez solicitada, revisar la contradicción', () => {
    const e = caso()
    expect(siguienteActuacion(e, calcularSenales(e, HOY))?.texto).toBe('Solicitar documentación')
    e.requeridos[0]!.solicitadoEl = HOY
    expect(siguienteActuacion(e, calcularSenales(e, HOY))?.texto).toBe('Revisar contradicción')
  })
})

describe('Recomendaciones', () => {
  it('recomienda algo concreto en cada expediente con señales y nada si está al día', () => {
    expect(construirRadar(EXPEDIENTES, HOY).map((r) => r.accion?.recomendacion)).toEqual([
      'Pedir a Marta Vega la documentación que falta',
      'Terminar la tarea pendiente',
      'Informar a Andrés Ibarra y retomar el asunto',
      undefined,
    ])
  })
})

describe('Citas', () => {
  it('localiza la página aunque cambien los espacios', () => {
    expect(localizarCita(EXPEDIENTES[0]!.documentos[0]!.paginas, 'queda  fijada\nen 42.800,00 euros')?.pagina).toBe(1)
  })
  it('rechaza citas inventadas o vacías', () => {
    expect(localizarCita([['texto']], 'otra cosa')).toBeNull()
    expect(localizarCita([['texto']], ' ')).toBeNull()
  })
  it.each([
    ['cuantia', '42800.00', 'fijada en 42.800,00 euros', true],
    ['cuantia', '42800.00', 'fijada en 48.200,00 euros', false],
    ['cuantia', '1850.50', 'la suma de 1850,5 €', true],
    ['cuantia', '800.00', 'fijada en 42.800,00 euros', false],
    ['fechaLimite', '2027-02-12', 'finaliza el 12 de febrero de 2027', true],
    ['fechaLimite', '2027-03-03', 'antes del 3 de Marzo del 2027', true],
    ['fechaLimite', '2027-02-12', 'vence el 12/02/2027', true],
    ['fechaLimite', '2027-02-12', 'en el plazo de diez días', false],
    ['contrario', 'Suministros Arcón, S.L.', 'contra SUMINISTROS ARCÓN SL', true],
    ['contrario', 'Otra, S.L.', 'contra Suministros Arcón, S.L.', false],
  ] as const)('%s %s en «%s»: %s', (campo, valor, cita, esperado) => {
    expect(citaContiene({ campo, valor, cita })).toBe(esperado)
  })
  it('no llama contradicción a un cambio de mayúsculas o puntuación', () => {
    const e = EXPEDIENTES[0]!
    expect(contrastar(e, { id: 'x', campo: 'contrario', valor: 'SUMINISTROS ARCON SL', cita: '', estado: 'pendiente' })).toBe('coincide')
  })
  it('distingue coincidencia, contradicción y dato nuevo', () => {
    const e = caso()
    expect(e.documentos[0]!.extracciones.map((x) => contrastar(e, x))).toEqual(['contradice', 'coincide', 'nuevo', 'coincide', 'nuevo'])
  })
})

describe('Valores', () => {
  it('lee importes en formato español y rechaza los ambiguos', () => {
    expect(leerValor('cuantia', '42.800,00 €')).toBe('42800.00')
    expect(leerValor('cuantia', '42800')).toBe('42800.00')
    expect(leerValor('cuantia', '42.80')).toBeNull()
    expect(leerValor('cuantia', 'mucho')).toBeNull()
  })
  it('muestra el importe con separador de miles', () => {
    expect(mostrarValor('cuantia', '4280.00').replace(/\s/g, ' ')).toBe('4.280,00 €')
  })
})
