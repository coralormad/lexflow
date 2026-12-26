import { useEffect, useRef, useState } from 'react'

/** Pasa a true la primera vez que el elemento entra en pantalla. */
export function useVisto<T extends Element>(margen = '0px 0px -15% 0px') {
  const ref = useRef<T>(null)
  const [visto, setVisto] = useState(false)
  useEffect(() => {
    const nodo = ref.current
    if (!nodo) return
    const observador = new IntersectionObserver(
      ([entrada]) => {
        if (!entrada?.isIntersecting) return
        setVisto(true)
        observador.disconnect()
      },
      { rootMargin: margen },
    )
    observador.observe(nodo)
    return () => observador.disconnect()
  }, [margen])
  return [ref, visto] as const
}
