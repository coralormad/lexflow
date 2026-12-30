import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useMatch } from 'react-router'
import { DESPACHO } from '../datos/despacho'
import { useEstado } from '../estado'
import { salir } from '../sesion'
import { Avatar } from './Avatar'
import { Avisos } from './Avisos'
import { BuscarTodo } from './BuscarTodo'
import { Icono, type NombreIcono } from './Icono'
import { AccionRapida, MenuNuevo, type Crear, type Rapida } from './Nuevo'

type Seccion = readonly [destino: string, nombre: string, icono: NombreIcono]
const GRUPOS: { nombre: string; secciones: Seccion[] }[] = [
  { nombre: 'Hoy', secciones: [['/radar', 'Radar', 'radar'], ['/agenda', 'Agenda', 'agenda'], ['/llamada', 'Llamada', 'telefono'], ['/consultas', 'Consultas', 'bandeja']] },
  { nombre: 'Despacho', secciones: [['/expedientes', 'Expedientes', 'carpeta'], ['/clientes', 'Clientes', 'personas'], ['/documentos', 'Documentos', 'documento'], ['/economia', 'Horas y minutas', 'reloj']] },
]
/** En el móvil, lo de cada día queda bajo el pulgar; el resto, en «Más». */
const A_MANO = ['/radar', '/agenda', '/llamada', '/expedientes']

export function Marco() {
  const { pathname, hash } = useLocation()
  const { consultas, expedientes, aviso, usuario, guardando } = useEstado()
  const panel = useRef<HTMLDivElement>(null)
  // Antes que los efectos de cada pantalla, que pueden saltar a una cita.
  useLayoutEffect(() => {
    const destino = hash && document.getElementById(hash.slice(1))
    if (destino) destino.scrollIntoView()
    else window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname, hash])

  const [buscar, setBuscar] = useState(false)
  const [accion, setAccion] = useState<{ que: Rapida; expediente?: string } | null>(null)
  const crear: Crear = (que, expediente) => setAccion({ que, expediente })
  const abierto = useMatch('/expedientes/:id/*')?.params.id
  const actual = expedientes.find((e) => e.id === abierto && e.estado === 'abierto')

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

  const contador = (destino: string) => destino === '/consultas' && consultas.length > 0 && <span className="contador">{consultas.length}<span className="sr-only"> por atender</span></span>
  const enMas = !A_MANO.some((d) => pathname.startsWith(d))

  return (
    <div className="lexflow flex min-h-dvh flex-col lg:grid lg:grid-cols-[232px_minmax(0,1fr)] print:block">
      {buscar && <BuscarTodo alCerrar={() => setBuscar(false)} />}
      {accion && <AccionRapida que={accion.que} inicial={accion.expediente} alCerrar={() => setAccion(null)} />}
      <a href="#contenido" className="boton boton-lleno fixed top-4 left-4 z-30 -translate-y-24 focus:translate-y-0">
        Ir al contenido
      </a>
      {/* En ordenador, columna lateral; en pantallas estrechas, barra arriba y accesos abajo. */}
      <header className="sobre-marino hidden bg-marino text-crema lg:block print:hidden">
        <div className="sticky top-0 flex h-dvh flex-col overflow-y-auto px-3 py-6">
          <Link to="/radar" className="px-3 py-1 font-serif text-[28px] leading-none tracking-[-0.02em]">LexFlow</Link>
          <nav aria-label="Principal" className="mt-7 space-y-6">
            {GRUPOS.map((g) => (
              <div key={g.nombre}>
                <p className="px-3 pb-1.5 text-[12px] text-crema/70">{g.nombre}</p>
                <ul className="space-y-0.5">
                  {g.secciones.map(([destino, nombre, icono]) => (
                    <li key={destino}><NavLink to={destino} className="enlace-menu"><Icono nombre={icono} />{nombre}{contador(destino)}</NavLink></li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
          <div className="mt-auto pt-8">
            <div className="flex items-center gap-2.5 border-t border-crema/20 px-2 pt-4">
              <Avatar nombre={usuario ?? ''} className="avatar-crema" />
              <p className="line-clamp-2 min-w-0 flex-1 text-[14px] leading-tight font-medium wrap-anywhere">{usuario}</p>
              <Link to="/" className="boton-lateral" aria-label="Ir a la web del despacho" title="Web del despacho"><Icono nombre="web" /></Link>
              <button type="button" className="boton-lateral" aria-label={`Salir de la cuenta de ${usuario}`} title="Salir" onClick={salir}><Icono nombre="salir" /></button>
            </div>
          </div>
        </div>
      </header>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="barra-superior print:hidden" data-guardando={guardando}>
          <Link to="/radar" className="mr-auto font-serif text-[25px] leading-none tracking-[-0.02em] lg:hidden">LexFlow</Link>
          <button type="button" className="buscar-todo" aria-keyshortcuts="Control+K" aria-label="Buscar en todo el despacho" onClick={() => setBuscar(true)}>
            <Icono nombre="buscar" /><span className="hidden lg:inline">Buscar expediente, cliente o documento</span><kbd aria-hidden="true" className="ml-auto hidden lg:inline">Ctrl K</kbd>
          </button>
          <MenuNuevo expediente={actual} crear={crear} />
        </div>
        <main id="contenido" tabIndex={-1} className="flex-1 outline-none">
          <div role="alert" className="sticky top-14 z-10">{aviso && <p className="bg-alerta text-white"><span className="contenedor block py-3">{aviso}</span></p>}</div>
          <Outlet context={crear} />
        </main>
        <footer className="contenedor mt-14 w-full pb-20 lg:pb-0 print:hidden">
          <p className="border-t border-trazo py-5 text-[13px] text-gris">
            Prototipo de {DESPACHO.nombre}, un despacho ficticio. Fecha simulada: 8 de febrero de 2027. No introduzcas datos de personas reales.
          </p>
        </footer>
      </div>

      <nav aria-label="Accesos" className="barra-inferior lg:hidden print:hidden">
        {GRUPOS.flatMap((g) => g.secciones).filter(([d]) => A_MANO.includes(d)).map(([destino, nombre, icono]) => (
          <NavLink key={destino} to={destino}><Icono nombre={icono} />{nombre}</NavLink>
        ))}
        <button type="button" popoverTarget="menu" data-actual={enMas}><Icono nombre="menu" />Más{contador('/consultas')}</button>
      </nav>
      <div ref={panel} id="menu" popover="auto" className="menu-movil sobre-marino">
        <nav aria-label="Menú" className="flex min-h-full flex-col px-5 pt-3 pb-[max(20px,env(safe-area-inset-bottom))]">
          <button type="button" popoverTarget="menu" popoverTargetAction="hide" className="boton boton-crema self-end"><Icono nombre="cerrar" />Cerrar</button>
          <ul className="my-6">
            {GRUPOS.flatMap((g) => g.secciones).map(([destino, nombre, icono]) => (
              <li key={destino}>
                <NavLink to={destino} onClick={() => panel.current?.hidePopover()} className="flex items-center gap-4 border-b border-crema/25 py-3.5 font-serif text-[24px] underline-offset-8 aria-[current=page]:underline"><Icono nombre={icono} />{nombre}{contador(destino)}</NavLink>
              </li>
            ))}
          </ul>
          <div className="mt-auto flex gap-2">
            <Link to="/" className="boton boton-crema flex-1"><Icono nombre="web" />Web</Link>
            <button type="button" className="boton boton-crema flex-1" aria-label={`Salir de la cuenta de ${usuario}`} onClick={salir}><Icono nombre="salir" />Salir</button>
          </div>
        </nav>
      </div>
      <Avisos />
    </div>
  )
}
