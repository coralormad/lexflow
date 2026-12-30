import type { ReactNode } from 'react'

interface Opcion { valor: string; nombre: ReactNode; cuenta?: number }

/** Un filtro de pocas opciones, todas a la vista: un clic en vez de los dos de un desplegable. */
export function Segmentos({ etiqueta, valor, opciones, alCambiar }: { etiqueta: string; valor: string; opciones: Opcion[]; alCambiar: (valor: string) => void }) {
  return (
    <div role="group" aria-label={etiqueta} className="segmentos">
      {opciones.map((o) => (
        <button key={o.valor} type="button" aria-pressed={valor === o.valor} onClick={() => alCambiar(o.valor)}>
          {o.nombre}{o.cuenta !== undefined && <span className="cuenta">{o.cuenta}</span>}
        </button>
      ))}
    </div>
  )
}
