import type { Extraccion } from './tipos'

const importe = new Intl.NumberFormat('es-ES', {
  style: 'currency',
  currency: 'EUR',
  useGrouping: 'always',
} as Intl.NumberFormatOptions)

const aFecha = (iso: string) => new Date(`${iso}T00:00:00Z`)

export const fechaCorta = (iso: string) =>
  aFecha(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

export const fechaLarga = (iso: string) =>
  aFecha(iso).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })

export const fechaConDia = (iso: string) =>
  aFecha(iso).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

/** Para textos que se envían o se presentan: «8 de febrero de 2027». */
export const fechaEscrita = (iso: string) =>
  aFecha(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

export const enlaceTelefono = (t: string) => `tel:${t.replace(/[^\d+]/g, '')}`

export const diasEntre = (desde: string, hasta: string) =>
  Math.round((aFecha(hasta).getTime() - aFecha(desde).getTime()) / 86_400_000)

export const ETIQUETAS: Record<Extraccion['campo'], string> = {
  cuantia: 'Cuantía',
  organo: 'Órgano judicial',
  contrario: 'Parte contraria',
  procurador: 'Representación procesal',
  fechaLimite: 'Fecha límite',
  tarea: 'Tarea propuesta',
}

export function mostrarValor(campo: Extraccion['campo'], valor: string | null) {
  if (valor === null) return 'Sin registrar'
  if (campo === 'cuantia') return importe.format(Number(valor))
  if (campo === 'fechaLimite') return fechaCorta(valor)
  return valor
}

/** Convierte lo que escribe el abogado al valor normalizado. Devuelve null si no es válido. */
export function leerValor(campo: Extraccion['campo'], texto: string): string | null {
  const limpio = texto.trim()
  if (!limpio) return null
  if (campo === 'cuantia') {
    const sinSimbolo = limpio.replace(/[€\s]/g, '')
    if (!/^(\d+|\d{1,3}(\.\d{3})+)(,\d{1,2})?$/.test(sinSimbolo)) return null
    const euros = Number(sinSimbolo.replaceAll('.', '').replace(',', '.'))
    // Por encima no cabe en la base de datos.
    return euros < 1e12 ? euros.toFixed(2) : null
  }
  if (campo === 'fechaLimite') return /^\d{4}-\d{2}-\d{2}$/.test(limpio) ? limpio : null
  return limpio
}
