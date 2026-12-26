import { useState } from 'react'
import { enlaceArchivo } from '../datos/servidor'
import type { Documento } from '../dominio/tipos'

/** Abre el archivo privado con un enlace que caduca al minuto. */
export function AbrirArchivo({ documento: d, clase = '' }: { documento: Documento; clase?: string }) {
  const [error, setError] = useState(false)
  if (!d.ruta) return null
  const ruta = d.ruta
  const abrir = async () => {
    setError(false)
    // La pestaña se abre antes de esperar: si no, el navegador la bloquea.
    const pestana = window.open('', '_blank')
    if (pestana) pestana.opener = null
    try {
      const enlace = await enlaceArchivo(ruta)
      if (pestana) pestana.location.replace(enlace)
      else location.assign(enlace)
    } catch {
      pestana?.close()
      setError(true)
    }
  }
  return (
    <>
      <button type="button" className={`boton ${clase}`} aria-label={`Abrir ${d.titulo}`} onClick={() => void abrir()}>Abrir</button>
      {error && <span role="alert" className="basis-full text-alerta">No se ha podido abrir. Inténtalo de nuevo.</span>}
    </>
  )
}
