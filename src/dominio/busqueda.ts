import type { Consulta } from './consulta'
import { fechaCorta } from './formato'
import { coincide, datosDeCliente, datosDeExpediente, plegar } from './gestion'
import { recortar } from './preguntas'
import type { Cliente, Documento, Expediente } from './tipos'

export interface Resultado {
  id: string
  titulo: string
  detalle: string
  destino: string
  /** Fragmento del documento donde aparece lo buscado. */
  pista?: string
}

export interface Grupo { nombre: string; total: number; resultados: Resultado[] }

export const MAXIMO = 5

/** El primer párrafo que contiene todas las palabras, con su página. */
function buscarDentro(d: Documento, q: string) {
  if (q.trim().length < 3) return undefined
  for (const [i, pagina] of d.paginas.entries()) {
    const parrafo = pagina.find((p) => coincide(q, [p]))
    if (parrafo) return `Pág. ${i + 1}: «${recortar(parrafo, plegar(q.trim()).split(/\s+/)[0]!)}»`
  }
  return undefined
}

/** Busca a la vez en expedientes, clientes, documentos (también en su texto) y consultas. */
export function buscarTodo(q: string, clientes: Cliente[], expedientes: Expediente[], consultas: Consulta[]): Grupo[] {
  if (q.trim().length < 2) return []
  const inicio = plegar(q.trim())
  const grupo = (nombre: string, todos: Resultado[]): Grupo => ({
    nombre,
    total: todos.length,
    // Primero lo que empieza por lo escrito; el resto conserva su orden.
    resultados: todos.toSorted((a, b) => Number(plegar(b.titulo).startsWith(inicio)) - Number(plegar(a.titulo).startsWith(inicio))).slice(0, MAXIMO),
  })
  const documentos = expedientes.flatMap((e) => e.documentos.map((d) => ({ d, e }))).sort((a, b) => b.d.fecha.localeCompare(a.d.fecha))
  return [
    grupo('Expedientes', expedientes
      .filter((e) => coincide(q, datosDeExpediente(e)))
      .map((e) => ({ id: e.id, titulo: e.titulo, detalle: `${e.referencia}, ${e.cliente.nombre}${e.estado === 'cerrado' ? ', cerrado' : ''}`, destino: `/expedientes/${e.id}` }))),
    grupo('Clientes', clientes
      .filter((c) => coincide(q, datosDeCliente(c)))
      .map((c) => ({ id: c.id, titulo: c.nombre, detalle: [c.tipo === 'empresa' && c.contacto !== c.nombre && c.contacto, c.telefono].filter(Boolean).join(', ') || 'Sin datos de contacto', destino: `/clientes/${c.id}` }))),
    grupo('Documentos', documentos.flatMap(({ d, e }): Resultado[] => {
      const pista = buscarDentro(d, q)
      if (!pista && !coincide(q, [d.titulo, d.tipo, e.referencia, e.titulo, e.cliente.nombre])) return []
      return [{ id: d.id, titulo: d.titulo, detalle: `${d.tipo}, ${fechaCorta(d.fecha)}, ${e.referencia}`, destino: d.paginas.length ? `/expedientes/${e.id}/documentos/${d.id}` : `/expedientes/${e.id}#documentos`, pista }]
    })),
    grupo('Consultas', consultas
      .filter((c) => coincide(q, [c.nombre, c.email]))
      .map((c) => ({ id: c.id, titulo: c.nombre, detalle: `Escribió el ${fechaCorta(c.fecha)}`, destino: `/consultas/${c.id}` }))),
  ].filter((g) => g.total > 0)
}
