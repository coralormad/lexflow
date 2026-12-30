import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { DESPACHO } from '../datos/despacho'
import { useEstado } from '../estado'
import { salir } from '../sesion'
import { BuscarTodo } from './BuscarTodo'

const SECCIONES = [['/radar', 'Radar'], ['/llamada', 'Llamada'], ['/agenda', 'Agenda'], ['/consultas', 'Consultas'], ['/expedientes', 'Expedientes'], ['/clientes', 'Clientes'], ['/documentos', 'Documentos'], ['/economia', 'Horas y minutas']] as const

export function Marco() {
  const { pathname, hash } = useLocation()
  const { consultas, aviso, usuario } = useEstado()
  const panel = useRef<HTMLDivElement>(null)
  // Antes que los efectos de cada pantalla, que pueden saltar a una cita.
  useLayoutEffect(() => {
    const destino = hash && document.getElementById(hash.slice(1))
    if (destino) destino.scrollIntoView()
    else window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname, hash])

  const [buscar, setBuscar] = useState(false)
  useEffect(() => {
    const atajo = (ev: KeyboardEvent) => {
      if (ev.key.toLowerCase() !== 'k' || !(ev.ctrlKey || ev.metaKey) || ev.altKey || ev.shiftKey) return
      ev.preventDefault()
      // Un diálogo abierto puede tener algo a medio escribir.
      if (!document.querySelector('dialog[open]')) setBuscar(true)
    }
    window.addEventListener('keydown', atajo)
    return () => window.removeEventListener('keydown', atajo)
  }, [])

  const contador = (destino: string) => destino === '/consultas' && consultas.length > 0 && ` (${consultas.length})`
  const cuenta = (
    <>
      <Link to="/" className="boton boton-crema flex-1">Web</Link>
      <button type="button" className="boton boton-crema flex-1" aria-label={`Salir de la cuenta de ${usuario}`} onClick={salir}>Salir</button>
    </>
  )

  return (
    <div className="flex min-h-dvh flex-col lg:grid lg:grid-cols-[216px_minmax(0,1fr)] print:block">
      {buscar && <BuscarTodo alCerrar={() => setBuscar(false)} />}
      <a href="#contenido" className="boton boton-lleno fixed left-4 top-4 z-20 -translate-y-24 focus:translate-y-0">
        Ir al contenido
      </a>
      {/* En ordenador, columna lateral; en pantallas estrechas, una fila con el botón del menú. */}
      <header className="sobre-marino bg-marino text-crema lg:border-r lg:border-crema/20 print:hidden">
        <div className="flex items-center justify-between gap-6 border-b border-crema/20 px-5 py-3 lg:sticky lg:top-0 lg:h-dvh lg:flex-col lg:items-stretch lg:justify-start lg:gap-0 lg:overflow-y-auto lg:border-0 lg:px-4 lg:py-8">
          <Link to="/radar" className="py-1 font-serif text-[26px] leading-none tracking-[-0.02em] lg:px-3 lg:text-[28px]">LexFlow</Link>
          <div className="mt-8 hidden lg:grid">
            <button type="button" className="boton boton-crema justify-between" aria-keyshortcuts="Control+K" onClick={() => setBuscar(true)}>Buscar<span aria-hidden="true" className="text-[12px] font-normal opacity-75">Ctrl K</span></button>
          </div>
          <nav aria-label="Principal" className="mt-5 hidden lg:block">
            <ul className="space-y-1">
              {SECCIONES.map(([destino, nombre]) => (
                <li key={destino}>
                  <NavLink to={destino} className="enlace-menu">{nombre}{contador(destino)}</NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <div className="mt-auto hidden gap-2 pt-8 lg:flex">{cuenta}</div>
          <div className="flex gap-2 lg:hidden">
            <button type="button" className="boton boton-crema" onClick={() => setBuscar(true)}>Buscar</button>
            <button type="button" popoverTarget="menu" className="boton boton-crema">Menú</button>
          </div>
        </div>
      </header>
      <div ref={panel} id="menu" popover="auto" className="menu-movil sobre-marino">
        <nav aria-label="Menú" className="flex min-h-full flex-col px-5 py-3">
          <button type="button" popoverTarget="menu" popoverTargetAction="hide" className="boton boton-crema self-end">Cerrar</button>
          <ul className="my-6">
            {SECCIONES.map(([destino, nombre]) => (
              <li key={destino}>
                <NavLink to={destino} onClick={() => panel.current?.hidePopover()} className="block border-b border-crema/25 py-3.5 font-serif text-[24px] underline-offset-8 aria-[current=page]:underline">{nombre}{contador(destino)}</NavLink>
              </li>
            ))}
          </ul>
          <div className="mt-auto flex gap-2">{cuenta}</div>
        </nav>
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <main id="contenido" tabIndex={-1} className="flex-1 outline-none">
          <div role="alert" className="sticky top-0 z-10">{aviso && <p className="bg-alerta text-white"><span className="contenedor block py-3">{aviso}</span></p>}</div>
          <Outlet />
        </main>
        <footer className="contenedor mt-20 w-full print:hidden">
          <p className="border-t border-linea py-6 text-[13px] text-gris">
            Prototipo de {DESPACHO.nombre}, un despacho ficticio. Fecha simulada: 8 de febrero de 2027. No introduzcas datos de personas reales.
          </p>
        </footer>
      </div>
    </div>
  )
}
