import { useState } from 'react'
import { useEstado } from '../estado'
import { Icono } from './Icono'

/** Se marca al pulsar y vuelve atrás si no se ha podido guardar. */
export function Casilla({ hecha, etiqueta, titulo = hecha ? 'Volver a pendiente' : 'Marcar como hecha', alCambiar }: { hecha: boolean; etiqueta: string; titulo?: string; alCambiar: () => Promise<boolean> }) {
  const { guardando } = useEstado()
  const [pulsada, setPulsada] = useState(false)
  const cambiar = async () => {
    if (guardando) return
    setPulsada(true)
    const guardado = await alCambiar()
    setPulsada(false)
    // Si la fila ha salido de la lista, el foco no se queda en el aire.
    if (guardado) requestAnimationFrame(() => { if (document.activeElement === document.body) document.getElementById('contenido')?.focus({ preventScroll: true }) })
  }
  return (
    <button type="button" className="casilla" data-hecha={hecha !== pulsada} aria-label={etiqueta} title={titulo} aria-disabled={guardando} onClick={() => void cambiar()}>
      <span><Icono nombre="hecho" /></span>
    </button>
  )
}
