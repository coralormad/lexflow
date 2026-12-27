import { useLayoutEffect } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { DESPACHO } from '../datos/despacho'
import { useEstado } from '../estado'
import { salir } from '../sesion'

const SECCIONES = [['/radar', 'Radar'], ['/llamada', 'Llamada'], ['/agenda', 'Agenda'], ['/consultas', 'Consultas'], ['/expedientes', 'Expedientes'], ['/clientes', 'Clientes'], ['/documentos', 'Documentos']] as const

export function Marco() {
  const { pathname } = useLocation()
  const { consultas, aviso, usuario } = useEstado()
  // Antes que los efectos de cada pantalla, que pueden saltar a una cita.
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#contenido" className="boton boton-lleno fixed left-4 top-4 z-20 -translate-y-24 focus:translate-y-0">
        Ir al contenido
      </a>
      <header className="sobre-marino bg-marino text-crema">
        <div className="contenedor flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-crema/20 py-4 lg:py-5">
          <Link to="/radar" className="py-1 font-serif text-[26px] leading-none tracking-[-0.02em] sm:text-[28px]">LexFlow</Link>
          <nav aria-label="Principal" className="order-last w-full xl:order-none xl:ml-auto xl:w-auto">
            <ul className="flex flex-wrap gap-x-4 text-[14px] sm:gap-7 sm:text-[15px]">
              {SECCIONES.map(([destino, nombre]) => (
                <li key={destino}>
                  <NavLink to={destino} className="block py-2 font-medium whitespace-nowrap underline-offset-8 aria-[current=page]:underline">
                    {nombre}{destino === '/consultas' && consultas.length > 0 && ` (${consultas.length})`}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <div className="flex items-center gap-2">
            <Link to="/" className="boton boton-crema">Web</Link>
            <button type="button" className="boton boton-crema" aria-label={`Salir de la cuenta de ${usuario}`} onClick={salir}>Salir</button>
          </div>
        </div>
      </header>
      <main id="contenido" tabIndex={-1} className="flex-1 outline-none">
        <div role="alert" className="sticky top-0 z-10">{aviso && <p className="bg-alerta text-white"><span className="contenedor block py-3">{aviso}</span></p>}</div>
        <Outlet />
      </main>
      <footer className="contenedor mt-20 w-full">
        <p className="border-t border-linea py-6 text-[13px] text-gris">
          Prototipo de {DESPACHO.nombre}, un despacho ficticio. Fecha simulada: 8 de febrero de 2027. No introduzcas datos de personas reales.
        </p>
      </footer>
    </div>
  )
}
