import { useEffect, useState } from 'react'
import { useEstado } from '../estado'
import { Icono } from './Icono'

/** Confirma lo que ya está guardado. Espera mientras se lee, se enfoca o la pestaña está oculta. */
export function Avisos() {
  const { exito, cerrarExito, alternarTarea, alternarRequerido } = useEstado()
  const [quieto, setQuieto] = useState(false)
  const id = exito?.id
  const duracion = exito?.deshacer ? 8000 : 4000

  useEffect(() => {
    if (id === undefined || quieto) return
    let espera = 0
    const programar = () => {
      clearTimeout(espera)
      if (!document.hidden) espera = window.setTimeout(cerrarExito, duracion)
    }
    programar()
    document.addEventListener('visibilitychange', programar)
    return () => {
      clearTimeout(espera)
      document.removeEventListener('visibilitychange', programar)
    }
    // oxlint-disable-next-line react/exhaustive-deps -- `cerrarExito` cambia en cada dibujo; solo cuenta el aviso
  }, [id, quieto, duracion])

  // Si el aviso se va con el foco o el ratón encima, el siguiente no debe quedarse fijo.
  useEffect(() => { if (id === undefined) setQuieto(false) }, [id])

  const deshacer = () => {
    const d = exito?.deshacer
    if (d) void (d.que === 'tarea' ? alternarTarea : alternarRequerido)(d.expediente, d.id)
  }

  return (
    <div role="status" className="avisos print:hidden">
      {exito && (
        <div key={exito.id} className="aviso sobre-marino" onMouseEnter={() => setQuieto(true)} onMouseLeave={() => setQuieto(false)} onFocus={() => setQuieto(true)} onBlur={() => setQuieto(false)}>
          <span className="aviso-icono"><Icono nombre="hecho" /></span>
          <span className="line-clamp-2 min-w-0 flex-1 wrap-anywhere">{exito.texto}</span>
          {exito.deshacer && <button type="button" className="aviso-boton" onClick={deshacer}>Deshacer</button>}
          <button type="button" className="aviso-boton" aria-label="Cerrar aviso" onClick={cerrarExito}><Icono nombre="cerrar" /></button>
        </div>
      )}
    </div>
  )
}
