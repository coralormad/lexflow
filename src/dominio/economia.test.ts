import { describe, expect, it } from 'vitest'
import { importeHora, leerDuracion, leerGasto, leerHora, minutosDeReloj, mostrarDuracion, pendiente, rentabilidad, resumen, totales, type Economia, type FormularioApunte } from './economia'

const hora = { id: 'h', expediente: 'e', fecha: '2027-02-01', minutos: 90, concepto: 'x', precio: 90, facturable: true, autor: null, minuta: null }
const gasto = { id: 'g', expediente: 'e', fecha: '2027-02-01', concepto: 'x', importe: 30.1, suplido: true, autor: null, minuta: null }
const minuta = { id: 'm', expediente: 'e', numero: 'M', fecha: '2027-02-01', cliente: 'c', nif: null, lineas: [], base: 300, iva: 21, cuotaIva: 63, irpf: 0, cuotaIrpf: 0, suplidos: 20, total: 383, cobradaEl: null, autor: null }
const f: FormularioApunte = { dia: '2027-02-08', concepto: ' Vista  previa ', duracion: '1:30', precio: '90', importe: '12,50', facturable: 'si', suplido: '' }

describe('Economía', () => {
  it('entiende la duración como la escribe una persona', () => {
    expect(['1:30', '1,5', '1.5 h', '90 min', '2'].map(leerDuracion)).toEqual([90, 90, 90, 90, 120])
    expect(['', '0', '1:75', '25', 'dos', '-1', '1441 min'].map(leerDuracion)).toEqual([null, null, null, null, null, null, null])
  })
  it('muestra solo las unidades que hacen falta', () => {
    expect([0, 30, 60, 90, 80_067].map(mostrarDuracion)).toEqual(['0 h', '30 min', '1 h', '1 h 30 min', '1.334 h 27 min'])
  })
  it('redondea cada línea al céntimo', () => {
    expect(importeHora({ minutos: 1, precio: 0.3 })).toBe(0.01)
    expect(importeHora({ minutos: 20, precio: 100 })).toBe(33.33)
  })
  it('no propone el tiempo de un cronómetro olvidado', () => {
    expect([0, 90, 719, 720, 7200].map((m) => minutosDeReloj(m * 60_000))).toEqual([1, 90, 719, null, null])
  })
  it('el IVA y el IRPF van sobre los honorarios, no sobre los suplidos', () => {
    expect(totales(100, 50, 21, 15)).toEqual({ cuotaIva: 21, cuotaIrpf: 15, total: 156 })
    expect(totales(33.33, 0.1, 21, 0).total).toBe(40.43)
  })
  it('no vuelve a cobrar lo que ya está en una minuta ni lo no facturable', () => {
    const ec: Economia = { gestiona: true, minutas: [], horas: [hora, { ...hora, id: '2', minuta: 'm' }, { ...hora, id: '3', facturable: false }, { ...hora, id: '4', expediente: 'otro' }], gastos: [gasto, { ...gasto, suplido: false }] }
    expect(pendiente(ec, 'e')).toMatchObject({ base: 135, totalSuplidos: 30.1 })
    expect(resumen(ec).porFacturar).toBe(300.1)
  })
  it('la rentabilidad descuenta los gastos propios y no cuenta minutas anuladas, IVA ni suplidos', () => {
    const ec: Economia = { gestiona: true, horas: [{ ...hora, minutos: 120 }], gastos: [{ ...gasto, suplido: false, importe: 100 }], minutas: [{ ...minuta, estado: 'cobrada' }, { ...minuta, estado: 'anulada' }] }
    expect(rentabilidad(ec, 'e')).toMatchObject({ facturado: 300, gastos: 100, resultado: 200, porHora: 100 })
    expect(rentabilidad(ec, 'vacío').porHora).toBeNull()
    expect(resumen(ec)).toMatchObject({ cobrado: 383, porCobrar: 0 })
  })
  it('valida los formularios y no admite fechas futuras', () => {
    expect(leerHora(f, '2027-02-08').valor).toEqual({ fecha: '2027-02-08', concepto: 'Vista previa', minutos: 90, precio: 90, facturable: true })
    expect(leerGasto(f, '2027-02-08').valor).toMatchObject({ importe: 12.5, suplido: false })
    expect(Object.keys(leerHora({ ...f, dia: '2027-02-09', concepto: '', duracion: 'x', precio: '' }, '2027-02-08').errores!).sort()).toEqual(['concepto', 'dia', 'duracion', 'precio'])
    expect(leerGasto({ ...f, importe: '0' }, '2027-02-08').errores).toHaveProperty('importe')
  })
})
