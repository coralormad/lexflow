import { useEffect, useRef, type ReactNode } from 'react'

/** El mismo marco que el resto de diálogos. Mientras se guarda, Escape no lo cierra. */
export function Dialogo({ id, titulo, nota, bloqueado, alCerrar, children }: { id: string; titulo: string; nota: string; bloqueado: boolean; alCerrar: () => void; children: ReactNode }) {
  const nodo = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (nodo.current && !nodo.current.open) nodo.current.showModal()
  }, [])
  return (
    <dialog ref={nodo} className="dialogo" aria-labelledby={id} onClose={alCerrar} onCancel={(ev) => { if (bloqueado) ev.preventDefault() }}>
      <div className="bg-marino px-6 py-7 sm:px-8">
        <h2 id={id} className="text-[32px] leading-tight text-crema">{titulo}</h2>
        <p className="mt-2 text-crema/85">{nota}</p>
      </div>
      {children}
    </dialog>
  )
}
