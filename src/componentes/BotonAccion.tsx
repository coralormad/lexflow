import { useState } from 'react'
import { Link } from 'react-router'
import type { Accion } from '../dominio/radar'
import type { Expediente } from '../dominio/tipos'
import { DialogoBorrador } from './DialogoBorrador'

export function BotonAccion({ accion, expediente, principal }: { accion: Accion; expediente: Expediente; principal: boolean }) {
  const [abierto, setAbierto] = useState(false)
  const clase = principal ? 'boton boton-lleno' : 'boton'

  if (accion.tipo === 'enlace') {
    return (
      <Link to={accion.destino} className={clase}>
        {accion.texto}
      </Link>
    )
  }
  return (
    <>
      <button type="button" className={clase} onClick={() => setAbierto(true)}>
        {accion.texto}
      </button>
      {abierto && <DialogoBorrador expediente={expediente} alCerrar={() => setAbierto(false)} />}
    </>
  )
}
