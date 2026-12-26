import { useSearchParams } from 'react-router'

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

export function Buscador({ etiqueta, valor, alCambiar }: { etiqueta: string; valor: string; alCambiar: (v: string) => void }) {
  return (
    <div className="w-full min-w-0 sm:w-auto sm:max-w-[520px] sm:flex-1">
      <label htmlFor="buscar" className="mb-1.5 block font-medium text-marino">{etiqueta}</label>
      <input id="buscar" type="search" className="campo" autoComplete="off" value={valor} onChange={(e) => alCambiar(e.target.value)} />
    </div>
  )
}
