import { describe, expect, it } from 'vitest'
import { EXPEDIENTES, HOY } from '../datos/demo'
import { revisarDato } from './revision'

const contrato = EXPEDIENTES[0]!
const dato = (e: typeof contrato, id: string) => e.documentos[0]!.extracciones.find((x) => x.id === id)!

describe('Revisar un dato extraído', () => {
  it('una tarea lleva la fecha que elige el abogado, no la fecha límite de la ficha', () => {
    const e = revisarDato(contrato, 'd1', 'x3', { estado: 'aprobada', vence: '2027-02-10' }, HOY)
    expect(contrato.ficha.fechaLimite).toBe('2027-02-12')
    expect(e.tareas.at(-1)).toMatchObject({ titulo: 'Aportar certificados bancarios de 2025', vence: '2027-02-10', hecha: false })
    expect(dato(e, 'x3').estado).toBe('aprobada')
  })
  it('sin fecha no crea la tarea ni la da por revisada', () => {
    expect(revisarDato(contrato, 'd1', 'x3', { estado: 'aprobada' }, HOY)).toBe(contrato)
  })
  it('aprobar cambia la ficha y lo anota; descartar no la toca', () => {
    const si = revisarDato(contrato, 'd1', 'x1', { estado: 'aprobada' }, HOY)
    expect(si.ficha.cuantia).toBe('42800.00')
    expect(si.actuaciones[0]!.texto).toContain('Ficha actualizada. Cuantía')
    const no = revisarDato(contrato, 'd1', 'x1', { estado: 'descartada' }, HOY)
    expect(no.ficha).toEqual(contrato.ficha)
    expect(no.actuaciones).toEqual(contrato.actuaciones)
    expect(dato(no, 'x1').estado).toBe('descartada')
  })
  it('un valor corregido sustituye al propuesto', () => {
    const e = revisarDato(contrato, 'd1', 'x1', { estado: 'aprobada', valor: '40000.00' }, HOY)
    expect(e.ficha.cuantia).toBe('40000.00')
    expect(dato(e, 'x1').valor).toBe('40000.00')
  })
})
