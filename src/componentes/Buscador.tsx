import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { Icono } from './Icono'

/** La búsqueda vive en la dirección: se conserva al volver atrás y se puede compartir. */
export function useBusqueda() {
  const [parametros, setParametros] = useSearchParams()
  const cambiar = (nombre: string, valor: string) =>
    setParametros((p) => {
      if (valor) p.set(nombre, valor)
      else p.delete(nombre)
      return p
    }, { replace: true })
  return { parametros, q: parametros.get('q') ?? '', cambiar }
}

export function Buscador({ etiqueta, valor, alCambiar, grande = false }: { etiqueta: string; valor: string; alCambiar: (v: string) => void; grande?: boolean }) {
  return (
    <div className={`relative w-full min-w-0 ${grande ? 'max-w-[640px]' : 'sm:w-auto sm:max-w-[420px] sm:flex-1'}`}>
      <label htmlFor="buscar" className="sr-only">{etiqueta}</label>
      <Icono nombre="buscar" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-gris" />
      <input id="buscar" type="search" className={`campo campo-buscar ${grande ? 'campo-grande' : ''}`} autoComplete="off" autoFocus={grande} placeholder={etiqueta} value={valor} onChange={(e) => alCambiar(e.target.value)} />
    </div>
  )
}

const TRAMO = 40

/** Las listas largas se enseñan por partes. Buscar y filtrar siguen mirando la lista entera. */
export function useTramo<T>(lista: T[], filtro: string) {
  const [visto, setVisto] = useState({ filtro, n: TRAMO })
  const n = visto.filtro === filtro ? visto.n : TRAMO
  const quedan = lista.length - n
  return {
    visibles: quedan > 0 ? lista.slice(0, n) : lista,
    mas: quedan > 0 && (
      <button type="button" className="boton mx-auto my-5 flex" onClick={() => setVisto({ filtro, n: n + TRAMO })}>Mostrar {Math.min(TRAMO, quedan)} más, quedan {quedan}</button>
    ),
  }
}
