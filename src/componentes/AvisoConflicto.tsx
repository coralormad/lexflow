import type { ReactNode } from 'react'
import { conPunto, type Conflicto } from '../dominio/conflictos'

const VISIBLES = 5

/** Los enlaces se abren aparte para no perder lo que se está escribiendo. */
export function AvisoConflicto({ conflictos, children }: { conflictos: Conflicto[]; children?: ReactNode }) {
  if (conflictos.length === 0) return null
  const alto = conflictos.some((c) => c.nivel === 'alto')
  return (
    <div className={`border-l-4 bg-papel p-4 ${alto ? 'border-alerta' : 'border-aviso'}`}>
      <p className={`font-semibold ${alto ? 'text-alerta' : 'text-aviso'}`}>{alto ? 'Posible conflicto de intereses' : 'Coincidencia parcial: compruébala'}</p>
      <ul className="mt-2 space-y-1.5">
        {conflictos.slice(0, VISIBLES).map((c) => (
          <li key={c.destino} className="wrap-anywhere">{conPunto(c.texto)} <a href={c.destino} target="_blank" rel="noreferrer" className="enlace">{c.destino.startsWith('/clientes') ? 'Ver cliente' : 'Ver expediente'}<span className="sr-only"> (se abre en otra pestaña)</span></a></li>
        ))}
      </ul>
      {conflictos.length > VISIBLES && <p className="mt-2">Y {conflictos.length - VISIBLES} más.</p>}
      <p className="mt-2 text-[14px] text-gris">LexFlow compara nombres. La decisión es tuya.</p>
      {children}
    </div>
  )
}
