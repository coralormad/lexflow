import { useEffect, useState } from 'react'

/** Ancla (`#id`) de la sección que cruza el centro de la pantalla, o nulo si no es ninguna de la lista. `anclas` debe ser constante. */
export function useSeccion(anclas: readonly string[]) {
  const [actual, setActual] = useState<string | null>(null)
  useEffect(() => {
    const observador = new IntersectionObserver(
      (entradas) => {
        for (const e of entradas) {
          const ancla = `#${e.target.id}`
          setActual((previa) => (e.isIntersecting ? ancla : previa === ancla ? null : previa))
        }
      },
      { rootMargin: '-45% 0px -55% 0px' },
    )
    for (const a of anclas) {
      const nodo = document.querySelector(a)
      if (nodo) observador.observe(nodo)
    }
    return () => observador.disconnect()
  }, [anclas])
  return actual
}
