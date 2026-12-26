import { useEffect, useRef } from 'react'
import { useVisto } from './useVisto'

const DURACION = 1100

/** El número final siempre está disponible para lectores de pantalla; solo se anima la copia visual. */
export function Cifra({ valor, sufijo = '' }: { valor: number; sufijo?: string }) {
  const [ref, visto] = useVisto<HTMLSpanElement>()
  const numero = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const nodo = numero.current
    if (!visto || !nodo || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let cuadro = 0
    const inicio = performance.now()
    const avanzar = (ahora: number) => {
      const t = Math.min(1, Math.max(0, (ahora - inicio) / DURACION))
      nodo.textContent = `${Math.round(valor * (1 - (1 - t) ** 4))}${sufijo}`
      if (t < 1) cuadro = requestAnimationFrame(avanzar)
    }
    cuadro = requestAnimationFrame(avanzar)
    return () => {
      cancelAnimationFrame(cuadro)
      nodo.textContent = `${valor}${sufijo}`
    }
  }, [visto, valor, sufijo])

  return (
    <span ref={ref}>
      <span className="sr-only">{valor}{sufijo}</span>
      <span ref={numero} aria-hidden="true">{valor}{sufijo}</span>
    </span>
  )
}
