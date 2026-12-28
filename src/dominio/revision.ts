import { ETIQUETAS, mostrarValor } from './formato'
import { actuacion, anotarFecha } from './gestion'
import type { Expediente } from './tipos'

/** `valor` sustituye al propuesto. `vence` es la fecha que elige el abogado para una tarea. */
export type Decision = { estado: 'descartada' } | { estado: 'aprobada'; valor?: string; vence?: string }

/** Aplica lo que el abogado decide sobre un dato extraído. Una tarea sin fecha no se crea: el documento no siempre la dice y no se deduce de otra. */
export function revisarDato(original: Expediente, documento: string, extraccion: string, decision: Decision, hoy: string): Expediente {
  const e = structuredClone(original)
  const x = e.documentos.find((d) => d.id === documento)?.extracciones.find((i) => i.id === extraccion)
  if (!x) return original
  if (decision.estado === 'descartada') {
    x.estado = 'descartada'
    return e
  }
  const valor = decision.valor ?? x.valor
  if (x.campo === 'tarea') {
    if (!decision.vence) return original
    e.tareas.push({ id: crypto.randomUUID(), titulo: valor, vence: decision.vence, hecha: false })
    e.actuaciones.unshift(actuacion(hoy, `Tarea creada: ${valor}`))
  } else if (e.ficha[x.campo] !== valor) {
    const cambio = x.campo === 'fechaLimite' ? anotarFecha(valor, e.ficha.fechaLimite) : `${ETIQUETAS[x.campo]}: ${mostrarValor(x.campo, valor)}`
    e.ficha[x.campo] = valor
    e.actuaciones.unshift(actuacion(hoy, `Ficha actualizada. ${cambio}`))
  }
  x.valor = valor
  x.estado = 'aprobada'
  return e
}
