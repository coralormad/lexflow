import { useState } from 'react'
import { enlaceTelefono } from '../dominio/formato'
import type { Expediente } from '../dominio/tipos'
import { Anotar } from './Anotar'
import { EnlaceCorreo } from './EnlaceCorreo'

/** Abre el teléfono o el correo elegido y, a la vez, deja lista la anotación. Nada se guarda hasta confirmarla. */
export function Contactar({ expediente: e, clase = '' }: { expediente: Expediente; clase?: string }) {
  const [anotar, setAnotar] = useState<string | null>(null)
  const { contacto, telefono, email } = e.cliente
  return (
    <>
      {telefono && <a className={`boton ${clase}`} href={enlaceTelefono(telefono)} aria-label={`Llamar a ${contacto} y anotar la llamada`} onClick={() => setAnotar('Llamada')}>Llamar</a>}
      {email && <EnlaceCorreo className={`boton ${clase}`} para={email} etiqueta={`Escribir a ${contacto} y anotar el correo`} alAbrir={() => setAnotar('Correo')}>Escribir</EnlaceCorreo>}
      {anotar && <Anotar tipo="actuacion" clase={anotar} expediente={e} alCerrar={() => setAnotar(null)} />}
    </>
  )
}
