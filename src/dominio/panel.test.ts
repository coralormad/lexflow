import { describe, expect, it } from 'vitest'
import { CLIENTES, EXPEDIENTES, HOY } from '../datos/demo'
import { avance, calendario, hace, iniciales, ordenar, resumenPanel, ultimosMovimientos } from './panel'

describe('panel', () => {
  it('cuenta solo lo registrado en los expedientes abiertos', () => {
    const r = resumenPanel(EXPEDIENTES, CLIENTES, HOY)
    expect(r).toEqual({
      abiertos: 4, clientes: 4, clientesActivos: 4, tareas: { hechos: 0, total: 3 }, atrasadas: 1, documentos: { hechos: 3, total: 5 }, sinSolicitar: 1,
    })
    const cerrados = EXPEDIENTES.map((e) => ({ ...e, estado: 'cerrado' as const }))
    expect(resumenPanel(cerrados, CLIENTES, HOY)).toMatchObject({ abiertos: 0, clientes: 4, clientesActivos: 0, tareas: { total: 0 }, sinSolicitar: 0 })
  })

  it('separa lo recibido de lo hecho', () => {
    expect(avance(EXPEDIENTES[0]!)).toEqual({ documentos: { hechos: 2, total: 3 }, tareas: { hechos: 0, total: 1 } })
  })

  it('el calendario empieza el lunes de la semana actual, también en domingo y al cambiar de año', () => {
    const dias = calendario(['2027-02-12', '2027-02-12', '2027-03-05'], HOY)
    expect(dias).toHaveLength(14)
    expect(dias[0]).toMatchObject({ fecha: '2027-02-08', hoy: true })
    expect(dias[4]).toMatchObject({ fecha: '2027-02-12', estados: ['proximo', 'proximo'] })
    expect(calendario([], '2027-02-14')[0]?.fecha).toBe('2027-02-08')
    expect(calendario([], '2027-01-01')[0]?.fecha).toBe('2026-12-28')
  })

  it('los movimientos van de lo más nuevo a lo más antiguo y sin notas internas', () => {
    const [primero, ...resto] = EXPEDIENTES
    const conNota = [{ ...primero!, actuaciones: [{ id: 'n', fecha: HOY, texto: 'Nota: no contar' }, ...primero!.actuaciones] }, ...resto]
    const m = ultimosMovimientos(conNota, 3)
    expect(m.map((x) => x.actuacion.id)).toEqual(['a9', 'a1', 'a5'])
  })

  it('dice cuándo fue', () => {
    expect([HOY, '2027-02-07', '2027-01-29', '2026-02-09', '2026-02-08', '2024-02-01'].map((f) => hace(f, HOY))).toEqual(['hoy', 'ayer', 'hace 10 días', 'hace 364 días', 'hace un año', 'hace 3 años'])
  })

  it('saca iniciales de cualquier nombre', () => {
    expect(['Talleres Norte Vega, S.L.', 'Lucía Ferrer Montes', 'María de los Ángeles', 'Ñ', '李小龙', '👩‍⚖️', '', 'Arcón, S.L.'].map(iniciales)).toEqual(['TN', 'LF', 'MÁ', 'Ñ', '李', '·', '·', 'A'])
  })

  it('ordena por vencimiento dejando al final lo que no tiene fecha', () => {
    expect(ordenar(EXPEDIENTES, 'vencimiento').map((e) => e.referencia)).toEqual(['2026/0012', '2026/0044', '2026/0031', '2025/0147'])
    expect(ordenar(EXPEDIENTES, 'reciente')[0]?.referencia).toBe('2026/0044')
    expect(ordenar(EXPEDIENTES, 'cliente')[0]?.cliente.id).toBe('andres')
  })
})
