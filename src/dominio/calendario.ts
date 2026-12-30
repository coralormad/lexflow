import type { EntradaAgenda } from './agenda'

const escapar = (t: string) => t.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n')

/** El formato limita las líneas a 75 bytes; las siguientes empiezan con un espacio. */
function plegarLinea(linea: string) {
  const medir = new TextEncoder()
  const partes = ['']
  let bytes = 0
  for (const letra of linea) {
    const n = medir.encode(letra).length
    if (bytes + n > 74) {
      partes.push('')
      bytes = 0
    }
    partes[partes.length - 1] += letra
    bytes += n
  }
  return partes.join('\r\n ')
}

const compacta = (iso: string) => iso.replaceAll('-', '')
export const diaSiguiente = (iso: string) => new Date(Date.parse(`${iso}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10)

/**
 * Archivo iCalendar (RFC 5545) con un día completo por entrada. Sin el nombre del cliente,
 * porque suele acabar en un calendario ajeno al despacho.
 */
export function crearCalendario(entradas: EntradaAgenda[], ahora: Date) {
  const sello = `${ahora.toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//LexFlow//Agenda//ES',
    'CALSCALE:GREGORIAN',
    ...entradas.flatMap((x) => [
      'BEGIN:VEVENT',
      // Siempre el mismo para la misma entrada: al repetir la descarga no debería duplicarse.
      `UID:${x.tipo}-${x.id}@lexflow`,
      `DTSTAMP:${sello}`,
      `DTSTART;VALUE=DATE:${compacta(x.fecha)}`,
      `DTEND;VALUE=DATE:${compacta(diaSiguiente(x.fecha))}`,
      `SUMMARY:${escapar(`${x.tipo === 'tarea' ? 'Tarea' : 'Vence'}: ${x.texto} (${x.expediente.referencia})`)}`,
      `DESCRIPTION:${escapar(`Expediente ${x.expediente.referencia}. Responsable: ${x.expediente.responsable}`)}`,
      'TRANSP:TRANSPARENT',
      // A las 9:00 del día anterior. Cada programa decide si respeta la alarma de un archivo.
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapar(`Mañana: ${x.texto} (${x.expediente.referencia})`)}`,
      'TRIGGER:-PT15H',
      'END:VALARM',
      'END:VEVENT',
    ]),
    'END:VCALENDAR',
    '',
  ].map(plegarLinea).join('\r\n')
}
