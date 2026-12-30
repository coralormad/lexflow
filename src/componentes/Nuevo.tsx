import { useEffect, useRef, useState } from 'react'
import { useNavigate, useOutletContext } from 'react-router'
import { coincide, datosDeExpediente } from '../dominio/gestion'
import { ordenar } from '../dominio/panel'
import type { Expediente } from '../dominio/tipos'
import { useEstado } from '../estado'
import { Anotar } from './Anotar'
import { Icono, type NombreIcono } from './Icono'
import { moverFoco } from './moverFoco'
import { SubirDocumento } from './SubirDocumento'

export type Rapida = 'tarea' | 'actuacion' | 'archivo'
/** Abre una acción desde cualquier pantalla. Sin expediente, primero se elige. */
export type Crear = (que: Rapida, expediente?: string) => void
export const useCrear = () => useOutletContext<Crear>()

const ACCIONES: { que: Rapida | '/expedientes/nuevo' | '/clientes/nuevo'; nombre: string; icono: NombreIcono }[] = [
  { que: 'tarea', nombre: 'Tarea', icono: 'tarea' },
  { que: 'actuacion', nombre: 'Llamada o nota', icono: 'telefono' },
  { que: 'archivo', nombre: 'Archivo', icono: 'subir' },
  { que: '/expedientes/nuevo', nombre: 'Expediente', icono: 'carpeta' },
  { que: '/clientes/nuevo', nombre: 'Cliente', icono: 'personas' },
]

/** `expediente` es el que está abierto en pantalla: la tarea, la nota o el archivo van directos a él. */
export function MenuNuevo({ expediente, crear }: { expediente?: Expediente; crear: Crear }) {
  const menu = useRef<HTMLDivElement>(null)
  const navegar = useNavigate()
  const elegir = (que: (typeof ACCIONES)[number]['que']) => {
    menu.current?.hidePopover()
    if (que === '/expedientes/nuevo' || que === '/clientes/nuevo') void navegar(que)
    else crear(que, expediente?.id)
  }
  return (
    <>
      <button type="button" popoverTarget="menu-nuevo" className="boton boton-nuevo"><Icono nombre="mas" />Nuevo</button>
      <div ref={menu} id="menu-nuevo" popover="auto" className="menu-nuevo" onKeyDown={(ev) => moverFoco(ev, 'button')}>
        {expediente && <p className="line-clamp-2 border-b border-trazo px-3 pt-1.5 pb-2.5 text-[13px] text-gris wrap-anywhere">En {expediente.titulo}</p>}
        <ul className="pt-1">
          {ACCIONES.map((a) => (
            <li key={a.que} className={a.que === '/expedientes/nuevo' ? 'mt-1 border-t border-trazo pt-1' : ''}>
              <button type="button" className="opcion-menu" onClick={() => elegir(a.que)}><Icono nombre={a.icono} />{a.nombre}</button>
            </li>
          ))}
        </ul>
      </div>
    </>
  )
}

const TITULOS: Record<Rapida, string> = { tarea: 'Nueva tarea', actuacion: 'Anotar llamada o nota', archivo: 'Subir archivo' }

export function AccionRapida({ que, inicial, alCerrar }: { que: Rapida; inicial?: string; alCerrar: () => void }) {
  const { expedientes } = useEstado()
  const [id, setId] = useState(inicial)
  const e = expedientes.find((x) => x.id === id)
  if (!e) return <ElegirExpediente titulo={TITULOS[que]} alElegir={setId} alCerrar={alCerrar} />
  return que === 'archivo' ? <SubirDocumento expediente={e} alCerrar={alCerrar} /> : <Anotar tipo={que} expediente={e} alCerrar={alCerrar} />
}

const VISIBLES = 6

function ElegirExpediente({ titulo, alElegir, alCerrar }: { titulo: string; alElegir: (id: string) => void; alCerrar: () => void }) {
  const { expedientes } = useEstado()
  const dialogo = useRef<HTMLDialogElement>(null)
  const [q, setQ] = useState('')
  const lista = ordenar(expedientes.filter((e) => e.estado === 'abierto' && coincide(q, datosDeExpediente(e))), 'reciente')

  useEffect(() => {
    const nodo = dialogo.current
    if (nodo && !nodo.open) nodo.showModal()
  }, [])

  return (
    <dialog ref={dialogo} className="dialogo dialogo-buscar" aria-labelledby="titulo-elegir" onClose={alCerrar} onKeyDown={(ev) => moverFoco(ev, 'input, .resultado')}>
      <form className="sticky top-0 z-1 border-b border-trazo bg-white p-4 sm:p-5" onSubmit={(ev) => { ev.preventDefault(); if (lista[0]) alElegir(lista[0].id) }}>
        <div className="flex items-center justify-between gap-3">
          <h2 id="titulo-elegir" className="text-[24px] leading-tight">{titulo}</h2>
          <button type="button" className="boton boton-icono" aria-label="Cerrar" onClick={() => { dialogo.current?.close(); alCerrar() }}><Icono nombre="cerrar" /></button>
        </div>
        <label htmlFor="elegir-expediente" className="mt-3 mb-1.5 block font-medium text-marino">¿En qué expediente?</label>
        <input id="elegir-expediente" type="search" className="campo" autoFocus autoComplete="off" maxLength={200} placeholder="Título, referencia o cliente" value={q} onChange={(ev) => setQ(ev.target.value)} />
      </form>
      <div className="p-2 sm:p-3">
        <p role="status" className={lista.length && lista.length <= VISIBLES ? 'sr-only' : 'px-2 py-2 text-[14px] text-gris'}>
          {lista.length === 0 ? (q.trim() ? `Ningún expediente abierto coincide con «${q.trim()}».` : 'No hay expedientes abiertos.') : lista.length > VISIBLES ? `${VISIBLES} de ${lista.length}. Escribe algo más para acotar.` : `${lista.length} expedientes`}
        </p>
        <ul>
          {lista.slice(0, VISIBLES).map((e) => (
            <li key={e.id}>
              <button type="button" className="resultado" onClick={() => alElegir(e.id)}>
                <span className="line-clamp-2 font-medium text-marino">{e.titulo}</span>
                <span className="line-clamp-1 text-[14px] text-gris">{e.referencia}, {e.cliente.nombre}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </dialog>
  )
}
