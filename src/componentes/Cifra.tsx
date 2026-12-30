import { useLayoutEffect, useRef } from 'react'
import { useVisto } from './useVisto'

/** Cifras del despacho que ya se han contado en esta visita: al volver a la pantalla aparecen quietas. */
const contadas = new Set<string>()

interface Props {
  valor: number
  sufijo?: string
  duracion?: number
  retardo?: number
  /** Con ella solo cuenta la primera vez; después, únicamente si cambia el valor. */
  clave?: string
}

/**
 * Cuenta desde cero al llegar con el scroll. El número final siempre está disponible para lectores de pantalla.
 * También cuenta con «reducir movimiento»: cambia el texto, pero nada se desplaza.
 */
export function Cifra({ valor, sufijo = '', duracion = 1800, retardo = 0, clave }: Props) {
  const [ref, visto] = useVisto<HTMLSpanElement>()
  const numero = useRef<HTMLSpanElement>(null)
  const mostrado = useRef(clave && contadas.has(clave) ? valor : 0)

  // Antes de pintar: si no, se vería un instante el valor final y después el cero.
  useLayoutEffect(() => {
    const nodo = numero.current
    if (!nodo) return
    const escribir = (n: number) => {
      mostrado.current = n
      nodo.textContent = `${n.toLocaleString('es-ES')}${sufijo}`
    }
    escribir(mostrado.current)
    const desde = mostrado.current
    if (!visto || desde === valor) return
    let cuadro = 0
    let inicio: number | null = null
    const avanzar = (ahora: number) => {
      inicio ??= ahora + retardo
      const t = Math.min(1, Math.max(0, (ahora - inicio) / duracion))
      escribir(Math.round(desde + (valor - desde) * (1 - (1 - t) ** 3)))
      if (t < 1) cuadro = requestAnimationFrame(avanzar)
      else if (clave) contadas.add(clave)
    }
    cuadro = requestAnimationFrame(avanzar)
    return () => cancelAnimationFrame(cuadro)
  }, [visto, valor, sufijo, duracion, retardo, clave])

  return (
    <span ref={ref}>
      <span className="sr-only">{valor.toLocaleString('es-ES')}{sufijo}</span>
      <span ref={numero} aria-hidden="true" className="tabular-nums" />
    </span>
  )
}
