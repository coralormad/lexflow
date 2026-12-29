import { contrastar, estaVerificado, localizarCita } from './citas'
import type { CampoFicha, Documento, Expediente, Extraccion } from './tipos'

export interface Cita { documento: Documento; extraccion: Extraccion; pagina: number }

/** Quién dice un dato de la ficha. «Con fuente» no significa que sea cierto: indica quién lo afirma. */
export type Fuente = { estado: 'con_fuente' | 'por_revisar' | 'en_duda'; cita: Cita } | { estado: 'sin_fuente' }

/**
 * Se calcula al mostrarla, no se guarda: si alguien cambia el dato, pierde la fuente solo.
 * Nulo si no hay dato ni documento que lo proponga. Las citas descartadas o sin comprobar no cuentan.
 */
export function fuenteDe(e: Expediente, campo: CampoFicha): Fuente | null {
  const citas = e.documentos.flatMap((documento) =>
    documento.extracciones
      .filter((x) => x.campo === campo && x.estado !== 'descartada' && estaVerificado(documento.paginas, x))
      .map((extraccion) => ({ documento, extraccion, pagina: localizarCita(documento.paginas, extraccion.cita)!.pagina + 1 })),
  )
  const buscar = (estado: Extraccion['estado'], contraste: ReturnType<typeof contrastar>) =>
    citas.find((c) => c.extraccion.estado === estado && contrastar(e, c.extraccion) === contraste)

  if (e.ficha[campo] === null) {
    const propuesta = buscar('pendiente', 'nuevo')
    return propuesta ? { estado: 'por_revisar', cita: propuesta } : null
  }
  // Una contradicción sin resolver pesa más que un respaldo; una ya resuelta, menos.
  const orden = [
    ['en_duda', buscar('pendiente', 'contradice')],
    ['con_fuente', buscar('aprobada', 'coincide')],
    ['en_duda', buscar('aprobada', 'contradice')],
    ['por_revisar', buscar('pendiente', 'coincide')],
  ] as const
  for (const [estado, cita] of orden) if (cita) return { estado, cita }
  return { estado: 'sin_fuente' }
}
