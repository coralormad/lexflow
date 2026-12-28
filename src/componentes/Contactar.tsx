import { useState } from 'react'
import { enlaceTelefono } from '../dominio/formato'
import type { Expediente } from '../dominio/tipos'
import { Anotar } from './Anotar'

/** Abre el teléfono o el correo del dispositivo y, a la vez, deja lista la anotación. Nada se guarda hasta confirmarla. */
export function Contactar({ expediente: e, clase = '' }: { expediente: Expediente; clase?: string }) {
  const [anotar, setAnotar] = useState<string | null>(null)
  const { contacto, telefono, email } = e.cliente
  return (
    <>
      {telefono && <a className={`boton ${clase}`} href={enlaceTelefono(telefono)} aria-label={`Llamar a ${contacto} y anotar la llamada`} onClick={() => setAnotar('Llamada')}>Llamar</a>}
      {email && <a className={`boton ${clase}`} href={`mailto:${email}`} aria-label={`Escribir a ${contacto} y anotar el correo`} onClick={() => setAnotar('Correo')}>Escribir</a>}
      {anotar && <Anotar tipo="actuacion" clase={anotar} expediente={e} alCerrar={() => setAnotar(null)} />}
    </>
  )
}
