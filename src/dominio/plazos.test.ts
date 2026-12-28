import { describe, expect, it } from 'vitest'
import { EXPEDIENTES, HOY } from '../datos/demo'
import { construirAgenda } from './agenda'
import { alternarTarea, editarExpediente } from './gestion'
import { cumplirVencimiento, estadoPlazo, esUrgente, textoPlazo, urgentes } from './plazos'
import { calcularSenales, construirRadar } from './radar'
import { revisarDato } from './revision'
import type { Expediente } from './tipos'

const contrato = EXPEDIENTES[0]!
const con = (fechaLimite: string | null, vence: string, hecha = false): Expediente => ({
  ...contrato, ficha: { ...contrato.ficha, fechaLimite }, tareas: [{ id: 't', titulo: 'Escrito', vence, hecha }],
})

describe('Estado del plazo', () => {
  it.each([
    ['ayer', '2027-02-07', HOY, 'vencido', 'Venció hace 1 día'],
    ['hoy', HOY, HOY, 'hoy', 'Vence hoy'],
    ['mañana', '2027-02-09', HOY, 'proximo', 'Vence en 1 día'],
    ['a 7 días', '2027-02-15', HOY, 'proximo', 'Vence en 7 días'],
    ['a 8 días', '2027-02-16', HOY, 'en_plazo', 'Vence en 8 días'],
    ['cambio de mes', '2027-03-01', '2027-02-28', 'proximo', 'Vence en 1 día'],
    ['cambio de año', '2026-12-31', '2027-01-01', 'vencido', 'Venció hace 1 día'],
    ['29 de febrero', '2028-03-01', '2028-02-28', 'proximo', 'Vence en 2 días'],
    ['cambio de hora', '2027-03-29', '2027-03-27', 'proximo', 'Vence en 2 días'],
  ] as const)('%s', (_, fecha, hoy, estado, texto) => {
    expect(estadoPlazo(fecha, hoy)).toBe(estado)
    expect(textoPlazo(fecha, hoy)).toBe(texto)
    expect(estadoPlazo(fecha, hoy, true)).toBe('completado')
  })
  it('solo es urgente lo de hoy y lo vencido', () => {
    expect((['vencido', 'hoy', 'proximo', 'en_plazo', 'completado'] as const).map(esUrgente)).toEqual([true, true, false, false, false])
  })
})

describe('Expediente en rojo', () => {
  it('se activa el mismo día, por el vencimiento o por una tarea, y lo más antiguo va primero', () => {
    expect(urgentes(contrato, '2027-02-10')).toEqual([])
    expect(urgentes(contrato, '2027-02-11').map((x) => x.texto)).toEqual(['Preparar escrito de aportación'])
    expect(urgentes(contrato, '2027-02-12').map((x) => x.fecha)).toEqual(['2027-02-11', '2027-02-12'])
  })
  it('se apaga al completar, sin fecha o con el expediente cerrado', () => {
    expect(urgentes(con(null, '2027-02-01', true), HOY)).toEqual([])
    const e = con('2027-02-01', '2027-02-01')
    expect(urgentes(e, HOY)).toHaveLength(2)
    expect(urgentes(cumplirVencimiento(alternarTarea(e, 't', HOY), HOY), HOY)).toEqual([])
    expect(urgentes({ ...e, estado: 'cerrado' }, HOY)).toEqual([])
  })
  it('el Radar distingue próximo de vencido sin cambiar la prioridad', () => {
    const estado = (hoy: string) => calcularSenales(contrato, hoy).find((s) => s.tipo === 'vencimiento')?.estado
    expect([estado(HOY), estado('2027-02-12'), estado('2027-02-13')]).toEqual(['proximo', 'hoy', 'vencido'])
    expect(construirRadar(EXPEDIENTES, HOY).map((r) => r.prioridad)).toEqual([10, 4, 2, 0])
  })
})

describe('Trazabilidad de las fechas', () => {
  it('cumplir un vencimiento lo quita de la Agenda y el Radar, y lo conserva en la cronología', () => {
    const e = cumplirVencimiento(contrato, HOY)
    expect(e).toMatchObject({ asuntoVencimiento: null, ficha: { fechaLimite: null, cuantia: contrato.ficha.cuantia } })
    expect(e.actuaciones[0]).toMatchObject({ fecha: HOY, texto: 'Vencimiento cumplido: Aportar documentación bancaria (fecha límite, 12 feb 2027)' })
    expect(construirAgenda([e]).map((x) => x.tipo)).toEqual(['tarea'])
    expect(calcularSenales(e, HOY).some((s) => s.tipo === 'vencimiento')).toBe(false)
    expect(cumplirVencimiento(e, HOY)).toBe(e)
  })
  it('al cambiar la fecha guarda la anterior', () => {
    const editar = (fechaLimite: string | null, asuntoVencimiento = contrato.asuntoVencimiento) =>
      editarExpediente(contrato, { ...contrato, asuntoVencimiento, ficha: { ...contrato.ficha, fechaLimite } }, HOY).actuaciones[0]!.texto
    expect(editar('2027-02-20')).toBe('Ficha actualizada. Fecha límite: 20 feb 2027 (antes, 12 feb 2027)')
    expect(editar(null, null)).toBe('Ficha actualizada. Fecha límite: Sin registrar (antes, 12 feb 2027). Qué vence: Sin registrar (antes, Aportar documentación bancaria)')
  })
  it('también si la fecha llega de un documento', () => {
    const aprobar = (fechaLimite: string | null) => revisarDato(con(fechaLimite, HOY), 'd1', 'x2', { estado: 'aprobada' }, HOY).actuaciones[0]!.texto
    expect(aprobar('2027-02-10')).toBe('Ficha actualizada. Fecha límite: 12 feb 2027 (antes, 10 feb 2027)')
    expect(aprobar(null)).toBe('Ficha actualizada. Fecha límite: 12 feb 2027')
  })
})
