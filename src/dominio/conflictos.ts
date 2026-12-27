import { plegar } from './gestion'
import type { Cliente, Expediente } from './tipos'

export interface Conflicto {
  /** Alto: el mismo nombre. Revisar: solo coincide una parte. */
  nivel: 'alto' | 'revisar'
  texto: string
  destino: string
}

const SIN_VALOR = new Set(['de', 'del', 'la', 'las', 'los', 'el', 'don', 'dona', 'sl', 'slu', 'sa', 'sau', 'slp', 'sll', 'sc', 'cb'])

/** «Vega Norte, S. L.» y «NORTE VEGA SL» dan las mismas palabras. */
const palabras = (nombre: string) =>
  new Set(plegar(nombre).replace(/[.ºª]/g, '').split(/[^\p{L}\p{N}]+/u).filter((p) => (p.length > 1 || /\d/.test(p)) && !SIN_VALOR.has(p)))

function comparar(a: Set<string>, b: Set<string>): Conflicto['nivel'] | null {
  const [corto, largo] = a.size <= b.size ? [a, b] : [b, a]
  if (corto.size === 0 || ![...corto].every((p) => largo.has(p))) return null
  if (corto.size === largo.size) return 'alto'
  return corto.size > 1 || [...corto][0]!.length > 3 ? 'revisar' : null
}

/** En la parte contraria puede haber varias personas: «Ana Ruiz y Juan Pérez». */
const personas = (contrario: string) => [
  palabras(contrario),
  ...contrario.split(/\s+[ye]\s+|[;/\n]/i).map(palabras).filter((p) => p.size > 1),
]

function mejor(unos: Set<string>[], otros: Set<string>[]) {
  const niveles = unos.flatMap((a) => otros.map((b) => comparar(a, b)))
  return niveles.includes('alto') ? 'alto' : niveles.includes('revisar') ? 'revisar' : null
}

const VERBO = { alto: 'coincide con', revisar: 'se parece a' }

const nombresDe = (c: Pick<Cliente, 'nombre' | 'contacto'>) => [palabras(c.nombre), palabras(c.contacto)]

/**
 * Busca a la parte contraria entre los clientes, y al cliente entre las partes contrarias de otros asuntos,
 * también cerrados. Compara nombres: ayuda a comprobar, no decide.
 */
export function buscarConflictos(
  cliente: Pick<Cliente, 'id' | 'nombre' | 'contacto'> | undefined, contrario: string, clientes: Cliente[], expedientes: Expediente[], omitir?: string,
): Conflicto[] {
  const conflictos: Conflicto[] = []
  const enfrente = personas(contrario)
  for (const c of clientes) {
    const nivel = mejor(enfrente, nombresDe(c))
    if (nivel) conflictos.push({ nivel, texto: c.id === cliente?.id ? `La parte contraria ${nivel === 'alto' ? 'coincide con el' : 'se parece al'} propio cliente, ${c.nombre}` : `La parte contraria ${VERBO[nivel]} un cliente del despacho, ${c.nombre}`, destino: `/clientes/${c.id}` })
  }
  if (cliente) {
    const suyos = nombresDe(cliente)
    for (const e of expedientes) {
      if (e.id === omitir || !e.ficha.contrario) continue
      const nivel = mejor(personas(e.ficha.contrario), suyos)
      if (nivel) conflictos.push({ nivel, texto: `${cliente.nombre} ${VERBO[nivel]} la parte contraria de ${e.referencia}, ${e.titulo}${e.estado === 'cerrado' ? ' (cerrado)' : ''}`, destino: `/expedientes/${e.id}` })
    }
  }
  return conflictos.sort((a, b) => a.nivel.localeCompare(b.nivel))
}

export const conPunto = (texto: string) => (texto.endsWith('.') ? texto : `${texto}.`)

/** Lo que queda en la cronología cuando se sigue adelante. */
export const anotarConflictos = (lista: Conflicto[]) =>
  `Posible conflicto de intereses revisado. ${lista.map((c) => conPunto(c.texto)).join(' ')}`.slice(0, 7900)

/**
 * Los que nadie ha revisado todavía. Pueden aparecer después de abrir el expediente: al aprobar la parte
 * contraria leída en un documento o al dar de alta a otro cliente.
 */
export const conflictosSinRevisar = (e: Expediente, clientes: Cliente[], expedientes: Expediente[]) =>
  buscarConflictos(e.cliente, e.ficha.contrario ?? '', clientes, expedientes, e.id)
    .filter((c) => !e.actuaciones.some((a) => a.texto.includes(c.texto)))
