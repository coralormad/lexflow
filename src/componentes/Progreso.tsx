import type { Avance } from '../dominio/panel'

/** Una barra con su cuenta escrita. Sin elementos no hay nada que medir y no sale. */
export function Progreso({ nombre, avance: { hechos, total }, className = '' }: { nombre: string; avance: Avance; className?: string }) {
  if (total === 0) return null
  return (
    <div className={`min-w-0 ${className}`}>
      <p className="flex justify-between gap-3 text-[13px] text-gris"><span>{nombre}</span><span className="font-medium whitespace-nowrap text-marino">{hechos} de {total}</span></p>
      <Barra hechos={hechos} total={total} />
    </div>
  )
}

/** Solo el trazo: quien la usa escribe la cuenta. */
export const Barra = ({ hechos, total }: Avance) => (
  <div aria-hidden="true" className="barra mt-1.5" data-completa={hechos === total}><span style={{ transform: `scaleX(${total ? hechos / total : 0})` }} /></div>
)
