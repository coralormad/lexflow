import { diasEntre } from './formato'
import type { Expediente } from './tipos'

export interface EntradaAgenda {
  id: string
  tipo: 'vencimiento' | 'tarea'
  fecha: string
  texto: string
  expediente: Expediente
}

/** Vencimientos y tareas sin hacer de los expedientes abiertos, por fecha. */
export function construirAgenda(expedientes: Expediente[]): EntradaAgenda[] {
  return expedientes
    .filter((e) => e.estado === 'abierto')
    .flatMap((expediente): EntradaAgenda[] => [
      ...(expediente.ficha.fechaLimite
        ? [{ id: expediente.id, tipo: 'vencimiento' as const, fecha: expediente.ficha.fechaLimite, texto: expediente.asuntoVencimiento ?? 'Vencimiento registrado', expediente }]
        : []),
      ...expediente.tareas.filter((t) => !t.hecha).map((t) => ({ id: t.id, tipo: 'tarea' as const, fecha: t.vence, texto: t.titulo, expediente })),
    ])
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || b.tipo.localeCompare(a.tipo) || a.expediente.referencia.localeCompare(b.expediente.referencia))
}

const TRAMOS = [
  { nombre: 'Atrasado', hasta: -1 },
  { nombre: 'Hoy', hasta: 0 },
  { nombre: 'Próximos 7 días', hasta: 7 },
  { nombre: 'Próximos 30 días', hasta: 30 },
  { nombre: 'Más adelante', hasta: Infinity },
]

export function agruparAgenda(entradas: EntradaAgenda[], hoy: string) {
  const tramoDe = (x: EntradaAgenda) => TRAMOS.find((t) => diasEntre(hoy, x.fecha) <= t.hasta)
  return TRAMOS.map((t) => ({ nombre: t.nombre, entradas: entradas.filter((x) => tramoDe(x) === t) })).filter((t) => t.entradas.length > 0)
}
