import type { Errores, Resultado } from './gestion'
import { leerValor } from './formato'

export interface Hora { id: string; expediente: string; fecha: string; minutos: number; concepto: string; precio: number; facturable: boolean; autor: string | null; minuta: string | null }
export interface Gasto { id: string; expediente: string; fecha: string; concepto: string; importe: number; suplido: boolean; autor: string | null; minuta: string | null }
export interface LineaMinuta { tipo: 'hora' | 'suplido'; fecha: string; concepto: string; minutos: number | null; precio: number | null; importe: number }
export interface Minuta {
  id: string; expediente: string; numero: string; fecha: string; cliente: string; nif: string | null; lineas: LineaMinuta[]
  base: number; iva: number; cuotaIva: number; irpf: number; cuotaIrpf: number; suplidos: number; total: number
  estado: 'emitida' | 'cobrada' | 'anulada'; cobradaEl: string | null; autor: string | null
}
/** `gestiona` es falso para quien solo ve sus propias horas. */
export interface Economia { gestiona: boolean; horas: Hora[]; gastos: Gasto[]; minutas: Minuta[] }

/** Se suma en céntimos enteros para que el total coincida con el que calcula la base de datos. */
const centimos = (euros: number) => Math.round(euros * 100)
const sumar = (importes: number[]) => importes.reduce((t, x) => t + centimos(x), 0) / 100

export const importeHora = (h: Pick<Hora, 'minutos' | 'precio'>) => Math.round((h.minutos * centimos(h.precio)) / 60) / 100

export function totales(base: number, suplidos: number, iva: number, irpf: number) {
  const parte = (pct: number) => Math.round((centimos(base) * centimos(pct)) / 10_000) / 100
  const cuotaIva = parte(iva)
  const cuotaIrpf = parte(irpf)
  return { cuotaIva, cuotaIrpf, total: sumar([base, cuotaIva, -cuotaIrpf, suplidos]) }
}

/** Lo que entraría hoy en una minuta de este expediente. */
export function pendiente(ec: Economia, expediente: string) {
  const horas = ec.horas.filter((h) => h.expediente === expediente && h.facturable && !h.minuta)
  const suplidos = ec.gastos.filter((g) => g.expediente === expediente && g.suplido && !g.minuta)
  return { horas, suplidos, base: sumar(horas.map(importeHora)), totalSuplidos: sumar(suplidos.map((g) => g.importe)) }
}

export interface Rentabilidad { expediente: string; minutos: number; porFacturar: number; facturado: number; gastos: number; resultado: number; porHora: number | null }

/** Facturado sin IVA ni suplidos, menos los gastos propios anotados. No cuenta sueldos ni gastos generales. */
export function rentabilidad(ec: Economia, expediente: string): Rentabilidad {
  const minutos = ec.horas.filter((h) => h.expediente === expediente).reduce((t, h) => t + h.minutos, 0)
  const p = pendiente(ec, expediente)
  const facturado = sumar(ec.minutas.filter((m) => m.expediente === expediente && m.estado !== 'anulada').map((m) => m.base))
  const gastos = sumar(ec.gastos.filter((g) => g.expediente === expediente && !g.suplido).map((g) => g.importe))
  const resultado = sumar([facturado, -gastos])
  return { expediente, minutos, porFacturar: sumar([p.base, p.totalSuplidos]), facturado, gastos, resultado, porHora: minutos && facturado ? Math.round((resultado * 6000) / minutos) / 100 : null }
}

export function resumen(ec: Economia) {
  const vivas = ec.minutas.filter((m) => m.estado !== 'anulada')
  return {
    porFacturar: sumar([...ec.horas.filter((h) => h.facturable && !h.minuta).map(importeHora), ...ec.gastos.filter((g) => g.suplido && !g.minuta).map((g) => g.importe)]),
    porCobrar: sumar(vivas.filter((m) => m.estado === 'emitida').map((m) => m.total)),
    cobrado: sumar(vivas.filter((m) => m.estado === 'cobrada').map((m) => m.total)),
    minutos: ec.horas.reduce((t, h) => t + h.minutos, 0),
  }
}

/** «1:30», «1,5» o «2» son horas; «45 min», minutos. Nulo si no se entiende. */
export function leerDuracion(texto: string): number | null {
  const t = texto.trim().toLowerCase()
  const reloj = /^(\d{1,2}):([0-5]\d)$/.exec(t)
  const horas = /^(\d{1,2}(?:[.,]\d{1,2})?)\s*h?$/.exec(t)
  const min = /^(\d{1,4})\s*min$/.exec(t)
  const minutos = reloj ? Number(reloj[1]) * 60 + Number(reloj[2]) : horas ? Math.round(Number(horas[1]!.replace(',', '.')) * 60) : min ? Number(min[1]) : 0
  return minutos >= 1 && minutos <= 1440 ? minutos : null
}

const miles = new Intl.NumberFormat('es-ES', { useGrouping: 'always' } as Intl.NumberFormatOptions)
export const mostrarDuracion = (minutos: number) => [minutos >= 60 || !minutos ? `${miles.format(Math.floor(minutos / 60))} h` : '', minutos % 60 ? `${minutos % 60} min` : ''].filter(Boolean).join(' ')
/** Lo que marca el cronómetro. A partir de 12 horas es nulo: lo normal es que se haya quedado en marcha, y ese tiempo no se propone. */
export const minutosDeReloj = (ms: number) => (ms >= 12 * 3_600_000 ? null : Math.max(1, Math.round(ms / 60_000)))
export const comoReloj = (minutos: number) => `${Math.floor(minutos / 60)}:${String(minutos % 60).padStart(2, '0')}`

export interface FormularioApunte { dia: string; concepto: string; duracion: string; precio: string; importe: string; facturable: string; suplido: string }
export type HoraNueva = Pick<Hora, 'fecha' | 'minutos' | 'concepto' | 'precio' | 'facturable'>
export type GastoNuevo = Pick<Gasto, 'fecha' | 'concepto' | 'importe' | 'suplido'>

function comun(f: FormularioApunte, hoy: string) {
  const errores: Errores<FormularioApunte> = {}
  const concepto = f.concepto.trim().replace(/\s+/g, ' ')
  if (!concepto) errores.concepto = 'Escribe el concepto'
  else if (concepto.length > 300) errores.concepto = 'Usa 300 caracteres como máximo'
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.dia) || f.dia < '2000-01-01') errores.dia = 'Elige una fecha completa'
  else if (f.dia > hoy) errores.dia = 'Anota solo lo que ya ha pasado'
  return { errores, concepto }
}

export function leerHora(f: FormularioApunte, hoy: string): Resultado<HoraNueva, FormularioApunte> {
  const { errores, concepto } = comun(f, hoy)
  const minutos = leerDuracion(f.duracion)
  const precio = leerValor('cuantia', f.precio)
  if (minutos === null) errores.duracion = 'Escribe el tiempo, por ejemplo 1:30 o 45 min'
  if (precio === null || Number(precio) >= 100_000) errores.precio = 'Escribe un precio por hora, por ejemplo 90,00'
  if (Object.keys(errores).length || minutos === null || precio === null) return { errores }
  return { valor: { fecha: f.dia, minutos, concepto, precio: Number(precio), facturable: f.facturable === 'si' } }
}

export function leerGasto(f: FormularioApunte, hoy: string): Resultado<GastoNuevo, FormularioApunte> {
  const { errores, concepto } = comun(f, hoy)
  const importe = leerValor('cuantia', f.importe)
  if (importe === null || Number(importe) <= 0 || Number(importe) >= 1e10) errores.importe = 'Escribe un importe mayor que cero, por ejemplo 12,50'
  if (Object.keys(errores).length || importe === null) return { errores }
  return { valor: { fecha: f.dia, concepto, importe: Number(importe), suplido: f.suplido === 'si' } }
}
