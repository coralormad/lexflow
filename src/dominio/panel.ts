import type { EntradaAgenda } from './agenda'
import { diasEntre } from './formato'
import { estadoPlazo, type EstadoPlazo } from './plazos'
import { esInterna } from './situacion'
import type { Actuacion, Cliente, Expediente } from './tipos'

/** Lo que enseña el panel. Solo cuenta lo registrado: nada se estima. */

export interface Avance { hechos: number; total: number }

/** No hay un porcentaje del asunto: LexFlow no sabe cuánto falta para resolverlo, solo qué está recibido y hecho. */
export const avance = (e: Expediente): { documentos: Avance; tareas: Avance } => ({
  documentos: { hechos: e.requeridos.filter((r) => r.recibido).length, total: e.requeridos.length },
  tareas: { hechos: e.tareas.filter((t) => t.hecha).length, total: e.tareas.length },
})

const sumar = (lista: Avance[]): Avance =>
  lista.reduce((a, b) => ({ hechos: a.hechos + b.hechos, total: a.total + b.total }), { hechos: 0, total: 0 })

/** Las cifras de cabecera, de los expedientes abiertos. */
export function resumenPanel(expedientes: Expediente[], clientes: Cliente[], hoy: string) {
  const abiertos = expedientes.filter((e) => e.estado === 'abierto')
  const avances = abiertos.map(avance)
  const pendientes = abiertos.flatMap((e) => e.tareas.filter((t) => !t.hecha))
  const activos = new Set(abiertos.map((e) => e.cliente.id))
  return {
    abiertos: abiertos.length,
    clientes: clientes.length,
    clientesActivos: clientes.filter((c) => activos.has(c.id)).length,
    tareas: sumar(avances.map((a) => a.tareas)),
    atrasadas: pendientes.filter((t) => estadoPlazo(t.vence, hoy) === 'vencido').length,
    documentos: sumar(avances.map((a) => a.documentos)),
    sinSolicitar: abiertos.flatMap((e) => e.requeridos).filter((r) => !r.recibido && !r.solicitadoEl).length,
  }
}

const sumarDias = (fecha: string, dias: number) => new Date(Date.parse(`${fecha}T00:00:00Z`) + dias * 86_400_000).toISOString().slice(0, 10)

export interface Dia { fecha: string; estados: EstadoPlazo[]; hoy: boolean; pasado: boolean; finDeSemana: boolean }

/** Semanas completas, de lunes a domingo, desde la actual. `fechas` puede repetir un día. */
export function calendario(fechas: string[], hoy: string, semanas = 2): Dia[] {
  const diaSemana = (new Date(`${hoy}T00:00:00Z`).getUTCDay() + 6) % 7
  const lunes = sumarDias(hoy, -diaSemana)
  return Array.from({ length: semanas * 7 }, (_, i) => {
    const fecha = sumarDias(lunes, i)
    return {
      fecha,
      estados: fechas.filter((f) => f === fecha).map((f) => estadoPlazo(f, hoy)),
      hoy: fecha === hoy,
      pasado: fecha < hoy,
      finDeSemana: i % 7 > 4,
    }
  })
}

export const atrasadas = (entradas: EntradaAgenda[], hoy: string) => entradas.filter((x) => diasEntre(hoy, x.fecha) < 0)

export interface Movimiento { actuacion: Actuacion; expediente: Expediente }

/** Lo último que ha pasado en los asuntos, sin las anotaciones internas. */
export const ultimosMovimientos = (expedientes: Expediente[], maximo: number): Movimiento[] =>
  expedientes
    .flatMap((expediente) => expediente.actuaciones.filter((a) => !esInterna(a)).slice(0, maximo).map((actuacion) => ({ actuacion, expediente })))
    .sort((a, b) => b.actuacion.fecha.localeCompare(a.actuacion.fecha))
    .slice(0, maximo)

/** «hoy», «ayer», «hace 10 días». */
export function hace(fecha: string, hoy: string) {
  const dias = diasEntre(fecha, hoy)
  return dias <= 0 ? 'hoy' : dias === 1 ? 'ayer' : dias < 365 ? `hace ${dias} días` : dias < 730 ? 'hace un año' : `hace ${Math.floor(dias / 365)} años`
}

const SIN_VALOR = /^(de|del|la|las|los|el|y|e|s\.?\s?[lac]\.?u?\.?)$/i

/** Una o dos letras para reconocer a alguien de un vistazo. Admite emojis y alfabetos sin mayúsculas. */
export function iniciales(nombre: string) {
  const palabras = nombre.split(/[\s,]+/).filter((p) => /^[\p{L}\d]/u.test(p) && !SIN_VALOR.test(p))
  return palabras.slice(0, 2).map((p) => [...p][0]).join('').toUpperCase() || '·'
}

export type Orden = 'reciente' | 'vencimiento' | 'cliente'

/** Sin fecha, al final: lo que vence va primero. */
export function ordenar(lista: Expediente[], orden: Orden) {
  const porReferencia = (a: Expediente, b: Expediente) => b.referencia.localeCompare(a.referencia)
  if (orden === 'cliente') return lista.toSorted((a, b) => a.cliente.nombre.localeCompare(b.cliente.nombre, 'es') || porReferencia(a, b))
  if (orden === 'vencimiento') return lista.toSorted((a, b) => (a.ficha.fechaLimite ?? '9999').localeCompare(b.ficha.fechaLimite ?? '9999') || porReferencia(a, b))
  return lista.toSorted(porReferencia)
}
