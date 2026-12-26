import type { Documento, Expediente, Extraccion } from './tipos'

export interface Ubicacion {
  pagina: number
  parrafo: number
  inicio: number
  fin: number
}

const normalizar = (texto: string) => texto.replace(/\s+/g, ' ').trim()

/** Busca la cita literal en el documento. Si no aparece, el dato no está verificado. */
export function localizarCita(paginas: string[][], cita: string): Ubicacion | null {
  const buscada = normalizar(cita)
  if (!buscada) return null
  for (const [pagina, parrafos] of paginas.entries()) {
    for (const [parrafo, texto] of parrafos.entries()) {
      const inicio = normalizar(texto).indexOf(buscada)
      if (inicio >= 0) return { pagina, parrafo, inicio, fin: inicio + buscada.length }
    }
  }
  return null
}

const compacto = (texto: string) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]/g, '')

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

const fechasEscritas = (cita: string) => [
  ...[...cita.toLowerCase().matchAll(/(\d{1,2})\s+de\s+(\p{L}+)\s+del?\s+(\d{4})/gu)].map((m) => [m[3], MESES.indexOf(m[2]!.replace('setiembre', 'septiembre')) + 1, m[1]]),
  ...[...cita.matchAll(/(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/g)].map((m) => [m[3], m[2], m[1]]),
  ...[...cita.matchAll(/(\d{4})-(\d{2})-(\d{2})/g)].map((m) => [m[1], m[2], m[3]]),
].map(([anio, mes, dia]) => `${anio}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`)

const importesEscritos = (cita: string) =>
  (cita.match(/\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:,\d{1,2})?/g) ?? []).map((n) => Number(n.replaceAll('.', '').replace(',', '.')))

/** Que la cita exista no basta: también debe contener el dato. Así una fecha calculada o un importe cambiado no se dan por buenos. */
export function citaContiene({ campo, valor, cita }: Pick<Extraccion, 'campo' | 'valor' | 'cita'>) {
  if (campo === 'tarea') return true
  if (campo === 'cuantia') return importesEscritos(cita).includes(Number(valor))
  if (campo === 'fechaLimite') return fechasEscritas(cita).includes(valor)
  return compacto(valor) !== '' && compacto(cita).includes(compacto(valor))
}

export const estaVerificado = (paginas: string[][], x: Extraccion) => localizarCita(paginas, x.cita) !== null && citaContiene(x)

export type Contraste = 'coincide' | 'contradice' | 'nuevo'

export function contrastar(expediente: Expediente, extraccion: Extraccion): Contraste {
  if (extraccion.campo === 'tarea') return 'nuevo'
  const actual = expediente.ficha[extraccion.campo]
  if (actual === null) return 'nuevo'
  // En los nombres, mayúsculas, tildes y puntuación no son una contradicción.
  const exacto = extraccion.campo === 'cuantia' || extraccion.campo === 'fechaLimite'
  return actual === extraccion.valor || (!exacto && compacto(actual) === compacto(extraccion.valor)) ? 'coincide' : 'contradice'
}

export const esContradiccion = (e: Expediente, d: Documento, x: Extraccion) =>
  x.estado === 'pendiente' && contrastar(e, x) === 'contradice' && estaVerificado(d.paginas, x)
