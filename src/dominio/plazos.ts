import { diasEntre, fechaCorta } from './formato'
import { actuacion } from './gestion'
import type { Expediente } from './tipos'

/** El rojo queda para `vencido` y `hoy`; `proximo` va en ámbar. */
export type EstadoPlazo = 'vencido' | 'hoy' | 'proximo' | 'en_plazo' | 'completado'

export const DIAS_AVISO = 7

export const enDias = (n: number) => (n === 1 ? '1 día' : `${n} días`)

/** Compara la fecha que escribió el abogado con la de hoy. No calcula plazos procesales. */
export function estadoPlazo(fecha: string, hoy: string, hecha = false): EstadoPlazo {
  if (hecha) return 'completado'
  const faltan = diasEntre(hoy, fecha)
  if (faltan < 0) return 'vencido'
  if (faltan === 0) return 'hoy'
  return faltan <= DIAS_AVISO ? 'proximo' : 'en_plazo'
}

export const esUrgente = (estado?: EstadoPlazo) => estado === 'vencido' || estado === 'hoy'

export function textoPlazo(fecha: string, hoy: string) {
  const faltan = diasEntre(hoy, fecha)
  return faltan < 0 ? `Venció hace ${enDias(-faltan)}` : faltan === 0 ? 'Vence hoy' : `Vence en ${enDias(faltan)}`
}

export const asuntoDe = (e: Expediente) => e.asuntoVencimiento ?? 'Vencimiento registrado'

/** Lo que vence hoy o ya venció, de lo más antiguo a lo más reciente. Un expediente cerrado no avisa. */
export function urgentes(e: Expediente, hoy: string): { texto: string; fecha: string }[] {
  if (e.estado === 'cerrado') return []
  return [
    ...(e.ficha.fechaLimite ? [{ texto: asuntoDe(e), fecha: e.ficha.fechaLimite }] : []),
    ...e.tareas.filter((t) => !t.hecha).map((t) => ({ texto: t.titulo, fecha: t.vence })),
  ]
    .filter((x) => esUrgente(estadoPlazo(x.fecha, hoy)))
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
}

/** Deja la ficha libre para el siguiente vencimiento. El cumplido queda en la cronología. */
export function cumplirVencimiento(e: Expediente, hoy: string): Expediente {
  const fecha = e.ficha.fechaLimite
  if (!fecha) return e
  return {
    ...e,
    ficha: { ...e.ficha, fechaLimite: null },
    asuntoVencimiento: null,
    actuaciones: [actuacion(hoy, `Vencimiento cumplido: ${asuntoDe(e)} (fecha límite, ${fechaCorta(fecha)})`), ...e.actuaciones],
  }
}
