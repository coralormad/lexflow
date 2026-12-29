import { describe, expect, it } from 'vitest'
import { EXPEDIENTES, HOY } from '../datos/demo'
import { fuenteDe } from './fuentes'
import { cumplirVencimiento } from './plazos'
import { calcularSenales } from './radar'
import { revisarDato } from './revision'
import type { Documento, Expediente, Ficha } from './tipos'

const contrato = EXPEDIENTES[0]!
const aprobar = (e: Expediente, x: string, valor?: string) => revisarDato(e, 'd1', x, { estado: 'aprobada', valor }, HOY)
const descartar = (e: Expediente, x: string) => revisarDato(e, 'd1', x, { estado: 'descartada' }, HOY)
const con = (e: Expediente, ficha: Partial<Ficha>): Expediente => ({ ...e, ficha: { ...e.ficha, ...ficha } })
const estado = (e: Expediente, campo: Parameters<typeof fuenteDe>[1]) => fuenteDe(e, campo)?.estado
/** Otro documento, más reciente, que fija la cuantía. */
const auto = (valor: string, cita: string): Documento => ({
  ...contrato.documentos[0]!, id: 'd9', titulo: 'Auto', paginas: [[], [`Se fija en ${cita} euros.`]],
  extracciones: [{ id: 'y1', campo: 'cuantia', valor, cita: `fija en ${cita} euros`, estado: 'pendiente' }],
})

describe('Quién dice cada dato de la ficha', () => {
  it('en duda: un documento sin revisar dice otra cosa, y es lo mismo que avisa el Radar', () => {
    expect(fuenteDe(contrato, 'cuantia')).toMatchObject({ estado: 'en_duda', cita: { pagina: 2, documento: { id: 'd1' }, extraccion: { id: 'x1', valor: '42800.00' } } })
    expect(calcularSenales(contrato, HOY).find((s) => s.tipo === 'contradiccion')?.enlace).toContain('dato=x1')
  })
  it('sin fuente: ninguna cita lo respalda', () => {
    expect(fuenteDe(contrato, 'organo')).toEqual({ estado: 'sin_fuente' })
  })
  it('por revisar: un documento lo respalda, pero nadie lo ha aprobado', () => {
    expect(fuenteDe(contrato, 'fechaLimite')).toMatchObject({ estado: 'por_revisar', cita: { pagina: 1, extraccion: { id: 'x2' } } })
  })
  it('con fuente: aprobado y con la cita comprobada', () => {
    expect(estado(aprobar(contrato, 'x2'), 'fechaLimite')).toBe('con_fuente')
    expect(estado(aprobar(contrato, 'x1'), 'cuantia')).toBe('con_fuente')
  })
  it('al editarlo a mano pierde la fuente, y la recupera si vuelve al valor citado', () => {
    const editado = con(aprobar(contrato, 'x2'), { fechaLimite: '2027-02-20' })
    expect(estado(editado, 'fechaLimite')).toBe('en_duda')
    expect(estado(con(editado, { fechaLimite: '2027-02-12' }), 'fechaLimite')).toBe('con_fuente')
  })
  it('un valor escrito a mano al revisar no se atribuye al documento', () => {
    expect(estado(aprobar(contrato, 'x1', '40000.00'), 'cuantia')).toBe('sin_fuente')
    expect(estado(aprobar(contrato, 'x5', 'Elena Robledo'), 'procurador')).toBe('sin_fuente')
  })
  it('mantener la ficha descarta la duda, pero no le da una fuente', () => {
    expect(estado(descartar(contrato, 'x1'), 'cuantia')).toBe('sin_fuente')
  })
  it('sin dato, solo enseña lo que propone una cita comprobada', () => {
    expect(fuenteDe(contrato, 'procurador')).toBeNull()
    expect(estado(con(contrato, { contrario: null }), 'contrario')).toBe('por_revisar')
    expect(fuenteDe(cumplirVencimiento(aprobar(contrato, 'x2'), HOY), 'fechaLimite')).toBeNull()
  })
  it('con dos documentos, la contradicción sin resolver manda y la resuelta no', () => {
    const aprobado = aprobar(contrato, 'x1')
    const conAuto = { ...aprobado, documentos: [auto('50000.00', '50.000,00'), ...aprobado.documentos] }
    expect(fuenteDe(conAuto, 'cuantia')).toMatchObject({ estado: 'en_duda', cita: { documento: { id: 'd9' } } })
    const resuelto = revisarDato(conAuto, 'd9', 'y1', { estado: 'aprobada' }, HOY)
    expect(resuelto.ficha.cuantia).toBe('50000.00')
    expect(fuenteDe(resuelto, 'cuantia')).toMatchObject({ estado: 'con_fuente', cita: { documento: { id: 'd9' } } })
  })
  it('mayúsculas y puntuación no ponen en duda un nombre', () => {
    expect(estado(con(contrato, { contrario: 'SUMINISTROS ARCON SL' }), 'contrario')).toBe('por_revisar')
  })
})
