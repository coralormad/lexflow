import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Link } from 'react-router'
import { buscarTodo } from '../dominio/busqueda'
import { useEstado } from '../estado'

/** Una sola búsqueda para todo el despacho. Se maneja también con las flechas y Entrar. */
export function BuscarTodo({ alCerrar }: { alCerrar: () => void }) {
  const { clientes, expedientes, consultas } = useEstado()
  const dialogo = useRef<HTMLDialogElement>(null)
  const [q, setQ] = useState('')
  const grupos = buscarTodo(q, clientes, expedientes, consultas)
  const total = grupos.reduce((n, g) => n + g.total, 0)

  useEffect(() => {
    const nodo = dialogo.current
    if (nodo && !nodo.open) nodo.showModal()
  }, [])

  // Sin esperar al evento «close», que puede llegar tarde: el buscador debe poder abrirse otra vez enseguida.
  const cerrar = () => {
    dialogo.current?.close()
    alCerrar()
  }

  const mover = (ev: KeyboardEvent<HTMLDialogElement>) => {
    if (ev.key !== 'ArrowDown' && ev.key !== 'ArrowUp') return
    const paradas = [...ev.currentTarget.querySelectorAll<HTMLElement>('input, a')]
    const destino = paradas[paradas.indexOf(document.activeElement as HTMLElement) + (ev.key === 'ArrowDown' ? 1 : -1)]
    if (!destino) return
    ev.preventDefault()
    destino.focus()
  }

  return (
    <dialog ref={dialogo} className="dialogo dialogo-buscar" aria-label="Buscar en todo el despacho" onClose={alCerrar} onCancel={cerrar} onKeyDown={mover}>
      <form
        role="search"
        className="sticky top-0 z-1 flex items-end gap-2 border-b border-linea bg-white p-4 sm:p-5"
        onSubmit={(ev) => {
          ev.preventDefault()
          dialogo.current?.querySelector('a')?.click()
        }}
      >
        <div className="min-w-0 flex-1">
          <label htmlFor="buscar-todo" className="mb-1.5 block font-medium text-marino">Buscar en todo el despacho</label>
          <input id="buscar-todo" type="search" className="campo" autoComplete="off" maxLength={200} value={q} onChange={(ev) => setQ(ev.target.value)} />
        </div>
        <button type="button" className="boton min-h-[42px]" onClick={cerrar}>Cerrar</button>
      </form>
      <div className="p-4 sm:p-5">
        <p role="status" className="text-[14px] text-gris">
          {q.trim().length < 2
            ? 'Expedientes, clientes, consultas y documentos, también por el texto de los que ya se han leído.'
            : total ? `${total} ${total === 1 ? 'resultado' : 'resultados'}` : `Nada coincide con «${q.trim()}».`}
        </p>
        {grupos.map((g) => (
          <section key={g.nombre} className="mt-5">
            <h2 className="border-b border-marino/30 pb-2 text-[20px] leading-tight">{g.nombre}</h2>
            <ul>
              {g.resultados.map((r) => (
                <li key={r.id} className="border-b border-linea">
                  <Link to={r.destino} className="resultado" onClick={cerrar}>
                    <span className="line-clamp-2 font-medium text-marino">{r.titulo}</span>
                    <span className="line-clamp-2 text-[14px] text-gris">{r.detalle}</span>
                    {r.pista && <span className="mt-1 line-clamp-3 text-[14px]">{r.pista}</span>}
                  </Link>
                </li>
              ))}
            </ul>
            {g.total > g.resultados.length && <p className="pt-2 text-[14px] text-gris">Y {g.total - g.resultados.length} más. Escribe algo más para acotar.</p>}
          </section>
        ))}
      </div>
    </dialog>
  )
}
