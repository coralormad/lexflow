import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import type { Documento } from '../dominio/tipos'
import { useEstado } from '../estado'

export function LeerDocumento({ expediente, documento: d }: { expediente: string; documento: Documento }) {
  const { leerDocumento } = useEstado()
  const navegar = useNavigate()
  const [leyendo, setLeyendo] = useState(false)
  const visible = useRef(true)
  useEffect(() => {
    visible.current = true
    return () => { visible.current = false }
  }, [])

  const leer = async () => {
    if (leyendo) return
    // Al terminar, este botón desaparece de la lista: solo se cambia de pantalla si quien lo pulsó sigue aquí.
    const desde = location.pathname
    setLeyendo(true)
    const hecho = await leerDocumento(d.id)
    if (hecho && location.pathname === desde) await navegar(`/expedientes/${expediente}/documentos/${d.id}`)
    else if (visible.current) setLeyendo(false)
  }
  return (
    <button type="button" className="boton boton-lleno" aria-disabled={leyendo} aria-label={leyendo ? undefined : `Leer con IA ${d.titulo}`} onClick={() => void leer()}>
      <span role="status">{leyendo ? 'Leyendo, puede tardar un minuto…' : 'Leer con IA'}</span>
    </button>
  )
}
