import { useState } from 'react'
import { HOY } from '../datos/demo'
import { correoCita, textoCita, type Cita } from '../dominio/cita'
import type { Consulta } from '../dominio/consulta'
import { useEstado } from '../estado'

export const ESTADO_CITA = {
  pedida: { nombre: 'Cita pedida', color: 'text-aviso' },
  confirmada: { nombre: 'Cita confirmada', color: 'text-ok' },
  rechazada: { nombre: 'Cita rechazada', color: 'text-gris' },
}

/** Responde el abogado; el aviso al cliente sale de su propio correo. */
export function CitaConsulta({ consulta: c, cita }: { consulta: Consulta; cita: Cita }) {
  const { responderCita, usuario } = useEstado()
  const [guardando, setGuardando] = useState(false)
  const { nombre, color } = ESTADO_CITA[cita.estado]
  const pasada = cita.fecha < HOY
  const correo = correoCita(c.nombre, cita, usuario ?? '')
  const responder = async (aceptar: boolean) => {
    setGuardando(true)
    await responderCita(c.id, aceptar)
    setGuardando(false)
  }

  return (
    <section className="mb-4 rounded-bloque bg-papel p-6">
      <h2 className={`text-[24px] leading-tight ${color}`} role="status">{nombre}</h2>
      <p className="mt-2 font-medium text-marino first-letter:uppercase">{textoCita(cita)}</p>
      {cita.estado === 'pedida' && <p className="mt-2">{pasada ? 'La fecha ya ha pasado.' : 'Al confirmarla, esa hora deja de ofrecerse en la web y aparece en la Agenda.'}</p>}
      <div className="mt-4 space-y-2">
        {cita.estado !== 'pedida' && <a className="boton w-full" href={`mailto:${c.email}?subject=${encodeURIComponent(correo.asunto)}&body=${encodeURIComponent(correo.texto.replaceAll('\n', '\r\n'))}`}>Avisar por correo</a>}
        {cita.estado !== 'confirmada' && !pasada && <button type="button" className={`boton w-full ${cita.estado === 'pedida' ? 'boton-lleno' : 'boton-discreto'}`} disabled={guardando} onClick={() => void responder(true)}>{cita.estado === 'pedida' ? 'Confirmar cita' : 'Confirmarla después de todo'}</button>}
        {cita.estado !== 'rechazada' && <button type="button" className={`boton w-full ${cita.estado === 'confirmada' ? 'boton-discreto' : ''}`} disabled={guardando} onClick={() => void responder(false)}>{cita.estado === 'pedida' ? 'No puedo a esa hora' : 'Cancelar la cita'}</button>}
      </div>
      {cita.estado !== 'pedida' && <p className="mt-3 text-[13px] text-gris">LexFlow no avisa al cliente: abre tu correo con el texto preparado.</p>}
    </section>
  )
}
