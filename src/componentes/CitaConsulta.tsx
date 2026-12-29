import { useState } from 'react'
import { Link } from 'react-router'
import { HOY } from '../datos/demo'
import { correoCita, textoCita, type Cita } from '../dominio/cita'
import type { Consulta } from '../dominio/consulta'
import { GOOGLE_ACTIVO } from '../datos/google'
import { useEstado } from '../estado'
import { ElegirCorreo, EnlaceCorreo } from './EnlaceCorreo'
import { useGoogle } from './GoogleCalendar'

export const ESTADO_CITA = {
  pedida: { nombre: 'Cita pedida', color: 'text-aviso' },
  confirmada: { nombre: 'Cita confirmada', color: 'text-ok' },
  rechazada: { nombre: 'Cita rechazada', color: 'text-gris' },
}

/** Responde el abogado. Con Google conectado, la invitación al cliente la envía Google; sin él, el aviso sale del correo del abogado. */
export function CitaConsulta({ consulta: c, cita }: { consulta: Consulta; cita: Cita }) {
  const { responderCita, invitarCita, usuario } = useEstado()
  const google = useGoogle()
  const [guardando, setGuardando] = useState(false)
  const { nombre, color } = ESTADO_CITA[cita.estado]
  const pasada = cita.fecha < HOY
  const correo = correoCita(c.nombre, cita, usuario ?? '')
  const responder = async (aceptar: boolean) => {
    setGuardando(true)
    if ((await responderCita(c.id, aceptar)) && (aceptar ? google : cita.invitada)) await invitarCita(c.id)
    setGuardando(false)
  }
  const ajustar = async () => {
    setGuardando(true)
    await invitarCita(c.id)
    setGuardando(false)
  }
  const sinInvitar = cita.estado === 'confirmada' && !cita.invitada && !pasada
  const sinRetirar = cita.estado === 'rechazada' && cita.invitada

  return (
    <section className="mb-4 rounded-bloque bg-papel p-6">
      <h2 className={`text-[24px] leading-tight ${color}`} role="status">{nombre}</h2>
      <p className="mt-2 font-medium text-marino first-letter:uppercase">{textoCita(cita)}</p>
      {cita.estado === 'pedida' && <p className="mt-2">{pasada ? 'La fecha ya ha pasado.' : 'Al confirmarla, esa hora deja de ofrecerse en la web y aparece en la Agenda.'}</p>}
      {cita.estado !== 'confirmada' && !pasada && google && !sinRetirar && <p className="mt-2 wrap-anywhere">También irá a tu Google Calendar, y Google enviará una invitación a <strong className="font-medium">{c.email}</strong>.</p>}
      {cita.estado === 'confirmada' && cita.invitada && <p className="mt-2 wrap-anywhere">Está en Google Calendar, con la invitación enviada a {c.email}.</p>}
      {sinInvitar && google && !guardando && <p className="mt-2 font-medium text-aviso">El cliente no tiene la invitación de Google.</p>}
      {sinRetirar && !guardando && <p className="mt-2 font-medium text-aviso">El cliente todavía tiene la invitación de Google.</p>}
      <div className="mt-4 space-y-2">
        {((sinInvitar && google) || sinRetirar) && <button type="button" className="boton boton-lleno w-full" disabled={guardando} onClick={() => void ajustar()}>{guardando ? 'Avisando con Google…' : sinRetirar ? 'Retirar la invitación' : 'Enviar la invitación'}</button>}
        {cita.estado !== 'pedida' && <EnlaceCorreo className="boton w-full" para={c.email} asunto={correo.asunto} texto={correo.texto}>Avisar por correo</EnlaceCorreo>}
        {cita.estado !== 'confirmada' && !pasada && <button type="button" className={`boton w-full ${cita.estado === 'pedida' ? 'boton-lleno' : 'boton-discreto'}`} disabled={guardando} onClick={() => void responder(true)}>{cita.estado === 'pedida' ? (google ? 'Confirmar e invitar' : 'Confirmar cita') : 'Confirmarla después de todo'}</button>}
        {cita.estado !== 'rechazada' && <button type="button" className={`boton w-full ${cita.estado === 'confirmada' ? 'boton-discreto' : ''}`} disabled={guardando} onClick={() => void responder(false)}>{cita.estado === 'pedida' ? 'No puedo a esa hora' : 'Cancelar la cita'}</button>}
      </div>
      {cita.estado !== 'pedida' && <div className="mt-3"><p className="text-[13px] text-gris">«Avisar por correo» abre tu correo con el texto preparado. LexFlow no lo envía.</p><ElegirCorreo id="correo-cita" /></div>}
      {GOOGLE_ACTIVO && google === false && cita.estado !== 'rechazada' && !pasada && <p className="mt-3 text-[13px] text-gris">Para invitar al cliente desde Google Calendar, <Link to="/agenda" className="enlace">conéctalo en la Agenda</Link>.</p>}
    </section>
  )
}
