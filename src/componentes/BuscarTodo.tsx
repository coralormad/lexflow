import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { HOY } from '../datos/demo'
import { buscarTodo } from '../dominio/busqueda'
import { construirRadar } from '../dominio/radar'
import { useEstado } from '../estado'
import { Icono } from './Icono'
import { moverFoco } from './moverFoco'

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

  // Antes de escribir, lo que probablemente se viene a buscar.
  const sugeridos = q.trim() ? [] : construirRadar(expedientes, HOY).slice(0, 5)

  return (
    <dialog ref={dialogo} className="dialogo dialogo-buscar" aria-label="Buscar en todo el despacho" onClose={alCerrar} onCancel={cerrar} onKeyDown={moverFoco}>
      <form
        role="search"
        className="sticky top-0 z-1 flex items-end gap-2 border-b border-linea bg-white p-4 sm:p-5"
        onSubmit={(ev) => {
          ev.preventDefault()
          if (total) dialogo.current?.querySelector('a')?.click()
        }}
      >
        <div className="min-w-0 flex-1">
          <label htmlFor="buscar-todo" className="mb-1.5 block font-medium text-marino">Buscar en todo el despacho</label>
          <input id="buscar-todo" type="search" className="campo" placeholder="Título, referencia, nombre, teléfono o texto" autoFocus autoComplete="off" maxLength={200} value={q} onChange={(ev) => setQ(ev.target.value)} />
        </div>
        <button type="button" className="boton boton-icono min-h-[42px]" aria-label="Cerrar" onClick={cerrar}><Icono nombre="cerrar" /></button>
      </form>
      <div className="p-4 sm:p-5">
        <p role="status" className="text-[14px] text-gris">
          {q.trim().length < 2
            ? 'Expedientes, clientes, consultas y documentos, también por el texto de los que ya se han leído.'
            : total ? `${total} ${total === 1 ? 'resultado' : 'resultados'}` : `Nada coincide con «${q.trim()}».`}
        </p>
        {sugeridos.length > 0 && (
          <section className="mt-5">
            <h2 className="border-b border-trazo pb-2 text-[20px] leading-tight">Por dónde empezar</h2>
            <ul className="mt-1">
              {sugeridos.map(({ expediente: e, accion }) => (
                <li key={e.id}>
                  <Link to={`/expedientes/${e.id}`} className="resultado" onClick={cerrar}>
                    <span className="line-clamp-2 font-medium text-marino">{e.titulo}</span>
                    <span className="line-clamp-1 text-[14px] text-gris">{e.referencia}, {accion?.recomendacion ?? 'al día'}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        {grupos.map((g) => (
          <section key={g.nombre} className="mt-5">
            <h2 className="border-b border-trazo pb-2 text-[20px] leading-tight">{g.nombre}</h2>
            <ul className="mt-1">
              {g.resultados.map((r) => (
                <li key={r.id}>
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
