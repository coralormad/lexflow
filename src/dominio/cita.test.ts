import { describe, expect, it } from 'vitest'
import { CLIENTES, CONSULTAS, HOY } from '../datos/demo'
import { agruparHuecos, correoCita, proximasCitas, textoCita, type Cita } from './cita'
import { abrirExpediente } from './consulta'
import { eventosDeTareas } from './google'

const cita: Cita = { fecha: '2027-02-10', hora: '10:00', invitada: false, estado: 'confirmada' }
const con = (c: Cita | null, id = 'c1') => ({ ...CONSULTAS[0]!, id, cita: c })
const abrir = (c: Cita | null) => abrirExpediente(con(c), CLIENTES[0]!, HOY, 'Clara Montalbán')

describe('Citas', () => {
  it('agrupa las horas por día', () => {
    expect(agruparHuecos([{ fecha: '2027-02-09', hora: '10:00' }, { fecha: '2027-02-09', hora: '12:00' }, { fecha: '2027-02-10', hora: '10:00' }]))
      .toEqual([{ fecha: '2027-02-09', horas: ['10:00', '12:00'] }, { fecha: '2027-02-10', horas: ['10:00'] }])
    expect(agruparHuecos([])).toEqual([])
  })

  it('en la Agenda solo salen las confirmadas que no han pasado, por orden', () => {
    const lista = [con({ ...cita, hora: '16:00' }, 'tarde'), con(cita, 'pronto'), con({ ...cita, estado: 'pedida' }), con({ ...cita, estado: 'rechazada' }), con({ ...cita, fecha: '2027-02-05' }), con({ ...cita, fecha: HOY }, 'hoy'), con(null)]
    expect(proximasCitas(lista, HOY).map((x) => x.consulta.id)).toEqual(['hoy', 'pronto', 'tarde'])
  })

  it('al abrir el expediente, la confirmada pasa a tarea con su fecha y queda en la cronología', () => {
    const e = abrir(cita)
    expect(e.tareas).toMatchObject([{ titulo: 'Cita con el cliente a las 10:00', vence: '2027-02-10', hecha: false }])
    expect(e.actuaciones.some((a) => a.texto === `Cita confirmada: ${textoCita(cita)}`)).toBe(true)
    expect(JSON.stringify(eventosDeTareas([e]))).not.toContain(CONSULTAS[0]!.nombre)
  })

  it('una cita sin confirmar no crea ninguna tarea', () => {
    for (const c of [null, { ...cita, estado: 'pedida' as const }, { ...cita, estado: 'rechazada' as const }]) expect(abrir(c).tareas).toEqual([])
  })

  it('el correo dice lo que se ha decidido', () => {
    expect(correoCita('Eva', cita, 'Clara').texto).toContain('Le confirmamos su cita del miércoles, 10 de febrero, a las 10:00.')
    expect(correoCita('Eva', { ...cita, estado: 'rechazada' }, 'Clara')).toMatchObject({ asunto: 'Su petición de cita', texto: expect.stringContaining('No podemos atenderle') })
  })
})
