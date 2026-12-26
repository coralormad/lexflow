import type { Documento, Expediente } from './tipos'
import { actuacion } from './gestion'

/** Los mismos formatos y tamaño que admite el almacén (supabase/migrations). */
const FORMATOS: Record<string, string> = {
  pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', txt: 'text/plain', doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
}
/** La IA solo lee lo que tiene texto por páginas que se pueda citar. */
export const sePuedeLeer = (d: Documento) => d.ruta !== null && d.paginas.length === 0 && (d.mime === 'application/pdf' || d.mime === 'text/plain')

const MAXIMO = 20 * 1024 * 1024

export const ACEPTA = Object.keys(FORMATOS).map((x) => `.${x}`).join(',')
export const TIPOS_DOCUMENTO = ['Notificación judicial', 'Escrito', 'Contrato', 'Factura', 'Comunicación', 'Informe', 'Identificación', 'Otro']

export interface Archivo { extension: string; mime: string; titulo: string }

/** El formato sale de la extensión: el navegador no siempre lo indica. */
export function leerArchivo(a: { name: string; size: number }): Archivo | { error: string } {
  const punto = a.name.lastIndexOf('.')
  const extension = a.name.slice(punto + 1).toLowerCase()
  const mime = punto > 0 && Object.hasOwn(FORMATOS, extension) ? FORMATOS[extension] : undefined
  if (!mime) return { error: 'Formato no admitido. Sube un PDF, Word, Excel, imagen JPG o PNG, o texto.' }
  if (a.size === 0) return { error: 'El archivo está vacío. Elige otro.' }
  if (a.size > MAXIMO) return { error: 'El archivo supera los 20 MB. Divídelo o reduce su tamaño.' }
  return { extension, mime, titulo: a.name.slice(0, punto).replace(/[_\s]+/g, ' ').trim().slice(0, 200) }
}

export interface NuevoDocumento { titulo: string; tipo: string; requerido: string }

export function anadirDocumento(e: Expediente, d: NuevoDocumento, archivo: { id: string; ruta: string; mime: string; tamano: number }, hoy: string): Expediente {
  return {
    ...e,
    documentos: [{ ...archivo, titulo: d.titulo, tipo: d.tipo, fecha: hoy, paginas: [], extracciones: [] }, ...e.documentos],
    requeridos: e.requeridos.map((r) => (r.id === d.requerido ? { ...r, recibido: true } : r)),
    actuaciones: [actuacion(hoy, `Documento añadido: ${d.titulo}`), ...e.actuaciones],
  }
}

export const mostrarTamano = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toLocaleString('es-ES', { maximumFractionDigits: 1 })} MB`
