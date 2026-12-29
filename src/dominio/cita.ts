import type { Consulta } from './consulta'
import { fechaLarga } from './formato'

export interface Hueco { fecha: string; hora: string }

/** Pedir no reserva la hora: solo la ocupa la cita que confirma el despacho. */
export interface Cita extends Hueco {
  estado: 'pedida' | 'confirmada' | 'rechazada'
  /** El cliente tiene en su correo una invitación de Google que sigue en pie. */
  invitada: boolean
}

/** «miércoles, 10 de febrero, a las 10:00» */
export const textoCita = (c: Hueco) => `${fechaLarga(c.fecha)}, a las ${c.hora}`

export const agruparHuecos = (huecos: Hueco[]) =>
  [...new Set(huecos.map((h) => h.fecha))].map((fecha) => ({ fecha, horas: huecos.filter((h) => h.fecha === fecha).map((h) => h.hora) }))

/** Citas confirmadas de consultas sin abrir. Al abrir el expediente pasan a ser una tarea suya. */
export const proximasCitas = (consultas: Consulta[], hoy: string) =>
  consultas
    .flatMap((consulta) => (consulta.cita?.estado === 'confirmada' && consulta.cita.fecha >= hoy ? [{ consulta, cita: consulta.cita }] : []))
    .sort((a, b) => (a.cita.fecha + a.cita.hora).localeCompare(b.cita.fecha + b.cita.hora))

/** Correo para que lo envíe el abogado desde su cuenta. LexFlow no envía nada. */
export function correoCita(nombre: string, cita: Cita, firma: string) {
  const cuando = textoCita(cita)
  const cuerpo = cita.estado === 'confirmada'
    ? `Le confirmamos su cita del ${cuando}.\n\nSi no puede venir, respóndanos a este correo.`
    : `No podemos atenderle el ${cuando}. ¿Qué otro día le viene bien?`
  return {
    asunto: cita.estado === 'confirmada' ? 'Cita confirmada' : 'Su petición de cita',
    texto: `Hola, ${nombre}:\n\n${cuerpo}\n\nUn saludo,\n${firma}`,
  }
}
