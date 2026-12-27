import type { ReactNode } from 'react'
import { useVisto } from './useVisto'

/** Entra una sola vez al llegar con el scroll. El retardo se hereda de `--retardo`. */
export function Aparece({ className = '', children }: { className?: string; children: ReactNode }) {
  const [ref, visto] = useVisto<HTMLDivElement>()
  return <div ref={ref} data-visto={visto} className={`aparece ${className}`}>{children}</div>
}
