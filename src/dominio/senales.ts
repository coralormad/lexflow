/**
 * Señales de urgencia que la IA puede ver en el relato. Se suman a las reglas y nunca las quitan.
 * El texto es fijo y sin nombres: al abrir el expediente pasa a ser una tarea y puede acabar en Google Calendar.
 */
export const SENALES = {
  peligro: { texto: 'Comprobar si hay una persona en peligro', regla: /persona en peligro/ },
  detencion: { texto: 'Comprobar si hay una persona detenida', regla: null },
  judicial: { texto: 'Comprobar si ha recibido un papel oficial', regla: /comunicación (judicial|oficial)|procedimiento judicial/ },
  laboral: { texto: 'Comprobar si hay un despido o una sanción, y el plazo para reclamar', regla: /^(Despido|Sanción)/ },
  fallecimiento: { texto: 'Comprobar si hay un fallecimiento reciente, y los plazos fiscales', regla: /^Fallecimiento/ },
} satisfies Record<string, { texto: string; regla: RegExp | null }>

export type TipoSenal = keyof typeof SENALES

const seguido = (t: string) => t.replace(/\s+/g, ' ').trim()

/** Devuelve la frase tal como está en el relato, o nulo si no aparece. */
export function fraseDelRelato(relato: string, frase: string): string | null {
  const buscada = seguido(frase).replace(/^[«"“]+|[»"”]+$/g, '')
  if (buscada.length < 6 || buscada.length > 200) return null
  const texto = seguido(relato)
  const inicio = texto.toLowerCase().indexOf(buscada.toLowerCase())
  return inicio < 0 ? null : texto.slice(inicio, inicio + buscada.length)
}
