import { describe, expect, it } from 'vitest'
import { CLIENTES, EXPEDIENTES, HOY } from '../datos/demo'
import { agruparAgenda, construirAgenda } from './agenda'
import { anotarConflictos, buscarConflictos, conflictosSinRevisar } from './conflictos'
import { alternarTarea } from './gestion'
import { eventosDeTareas } from './google'
import { alternarRequerido, anadirNovedad, leerNovedad, type FormularioNovedad } from './novedades'
import { calcularSenales, siguienteActuacion } from './radar'

const [contrato, despido, herencia] = EXPEDIENTES as [(typeof EXPEDIENTES)[0], (typeof EXPEDIENTES)[0], (typeof EXPEDIENTES)[0]]
const f: FormularioNovedad = { clase: 'Llamada', detalle: ' Pregunta por el juicio ', dia: HOY, resultado: 'Contesta', seguimiento: '' }
const tipos = (e: typeof contrato) => calcularSenales(e, HOY).map((s) => s.tipo)

describe('Anotar a mano', () => {
  it('una llamada queda en su fecha y quita el aviso de inactividad', () => {
    expect(tipos(herencia)).toEqual(['inactividad'])
    const n = leerNovedad('actuacion', { ...f, dia: '2027-02-01' }, herencia, HOY).valor!
    const e = anadirNovedad(herencia, n, HOY)
    expect(e.actuaciones[0]).toMatchObject({ fecha: '2027-02-01', texto: 'Llamada (contesta): Pregunta por el juicio' })
    expect(tipos(e)).toEqual([])
    const antigua = anadirNovedad(contrato, { tipo: 'actuacion', clase: 'Nota', texto: 'x', fecha: '2026-12-01' }, HOY)
    expect(antigua.actuaciones.map((a) => a.fecha)).toEqual(['2027-01-29', '2026-12-03', '2026-12-01', '2026-11-16', '2026-10-06'])
  })
  it('no admite textos vacíos, demasiado largos ni fechas imposibles', () => {
    expect(Object.keys(leerNovedad('actuacion', { ...f, clase: 'Nota', detalle: ' ', dia: '2027-02-09' }, contrato, HOY).errores!)).toEqual(['detalle', 'dia'])
    expect(leerNovedad('tarea', { ...f, detalle: 'a'.repeat(301) }, contrato, HOY).errores?.detalle).toContain('300')
    expect(leerNovedad('tarea', { ...f, dia: '0027-02-09' }, contrato, HOY).errores?.dia).toBeTruthy()
    expect(leerNovedad('tarea', { ...f, dia: '2027-02-09' }, contrato, HOY).valor).toBeTruthy()
    expect(leerNovedad('documento', { ...f, detalle: 'certificados bancarios de 2025', dia: '' }, contrato, HOY).errores?.detalle).toContain('ya está')
  })
  it('un contacto exige resultado, y las observaciones son opcionales', () => {
    expect(Object.keys(leerNovedad('actuacion', { ...f, resultado: '' }, contrato, HOY).errores!)).toEqual(['resultado'])
    expect(leerNovedad('actuacion', { ...f, clase: 'Correo', resultado: 'Contesta' }, contrato, HOY).errores?.resultado).toBeTruthy()
    const n = leerNovedad('actuacion', { ...f, resultado: 'No contesta', detalle: '' }, contrato, HOY).valor!
    expect(anadirNovedad(contrato, n, HOY).actuaciones[0]!.texto).toBe('Llamada (no contesta)')
    expect(leerNovedad('actuacion', { ...f, clase: 'Nota', resultado: '' }, contrato, HOY).valor).toEqual({ tipo: 'actuacion', clase: 'Nota', texto: 'Pregunta por el juicio', fecha: HOY })
  })
  it('programa el siguiente contacto solo si el abogado elige una fecha', () => {
    const leer = (seguimiento: string, e = herencia) => leerNovedad('actuacion', { ...f, seguimiento }, e, HOY)
    expect(anadirNovedad(herencia, leer('').valor!, HOY).tareas).toEqual([])
    const e = anadirNovedad(herencia, leer('2027-02-10').valor!, HOY)
    expect(e.tareas).toMatchObject([{ titulo: 'Volver a contactar con el cliente', vence: '2027-02-10', hecha: false }])
    expect(e.actuaciones.slice(0, 2).map((a) => a.texto)).toEqual(['Tarea creada: Volver a contactar con el cliente', 'Llamada (contesta): Pregunta por el juicio'])
    expect(JSON.stringify(eventosDeTareas([e]))).not.toContain('Ibarra')
    expect(leer(HOY).valor).toBeTruthy()
    expect(leer('2027-02-07').errores?.seguimiento).toContain('posterior')
    expect(leer('2027-02-10', { ...herencia, estado: 'cerrado' }).valor).not.toHaveProperty('seguimiento')
  })
  it('una tarea para hoy aparece en el Radar', () => {
    expect(tipos(anadirNovedad(herencia, { tipo: 'tarea', titulo: 'Llamar', vence: HOY }, HOY))).toEqual(['tarea'])
  })
  it('un documento nuevo prepara el mensaje para pedirlo, sin perder el que ya había', () => {
    const e = anadirNovedad(herencia, { tipo: 'documento', nombre: 'Testamento' }, HOY)
    expect(siguienteActuacion(e, calcularSenales(e, HOY))?.tipo).toBe('borrador')
    expect(e.borrador).toMatchObject({ aprobado: false, texto: expect.stringContaining('- Testamento') })
    const otro = anadirNovedad(contrato, { tipo: 'documento', nombre: 'Poder' }, HOY).borrador!.texto
    expect(otro).toContain('certificados bancarios')
    expect(otro.indexOf('Poder')).toBeLessThan(otro.indexOf('Un saludo'))
    // Las nóminas ya se pidieron: el mensaje nuevo solo pide lo nuevo.
    expect(anadirNovedad(despido, { tipo: 'documento', nombre: 'Contrato' }, HOY).borrador!.texto).not.toContain('nóminas')
  })
  it('un documento recibido en papel se marca y se puede corregir', () => {
    const id = despido.requeridos[0]!.id
    const e = alternarRequerido(despido, id, HOY)
    expect(tipos(e)).not.toContain('documentacion')
    expect(alternarRequerido(e, id, HOY).requeridos).toEqual(despido.requeridos)
  })
})

describe('Conflicto de intereses', () => {
  const [talleres, lucia] = CLIENTES as [(typeof CLIENTES)[0], (typeof CLIENTES)[0]]
  const buscar = (contrario: string, cliente = lucia) => buscarConflictos(cliente, contrario, CLIENTES, EXPEDIENTES).map((c) => c.nivel)
  const nuevo = (nombre: string) => ({ ...lucia, id: 'nuevo', nombre, contacto: nombre })

  it('no avisa en los datos de ejemplo', () => {
    for (const e of EXPEDIENTES) expect(buscarConflictos(e.cliente, e.ficha.contrario ?? '', CLIENTES, EXPEDIENTES, e.id)).toEqual([])
  })
  it('encuentra a un cliente como parte contraria aunque se escriba de otra forma', () => {
    expect(buscar('TALLERES NORTE VEGA S. L.')).toEqual(['alto'])
    expect(buscar('Ibarra Soler, Andres')).toEqual(['alto'])
    expect(buscar('Juan Pérez y Andrés Ibarra Soler')).toEqual(['alto'])
    expect(buscar('Talleres Vega')).toEqual(['revisar'])
  })
  it('no confunde un apellido común, una forma societaria ni un campo vacío', () => {
    expect(buscar('Ana Vega Ruiz')).toEqual([])
    expect(buscar('S.L.')).toEqual([])
    expect(buscar('')).toEqual([])
  })
  it('encuentra a un cliente nuevo que ya estuvo enfrente, también en asuntos cerrados', () => {
    const cerrado = { ...contrato, estado: 'cerrado' as const }
    const c = buscarConflictos(nuevo('Suministros Arcon SL'), '', CLIENTES, [cerrado])
    expect(c).toMatchObject([{ nivel: 'alto', destino: `/expedientes/${contrato.id}` }])
    expect(anotarConflictos(c)).toContain('2026/0012')
    expect(buscarConflictos(nuevo('Suministros Arcon SL'), '', CLIENTES, [cerrado], contrato.id)).toEqual([])
  })
  it('avisa también en un expediente ya abierto, hasta que alguien lo revisa', () => {
    const e = { ...despido, ficha: { ...despido.ficha, contrario: talleres.nombre } }
    const c = conflictosSinRevisar(e, CLIENTES, EXPEDIENTES)
    expect(c).toHaveLength(1)
    const texto = anotarConflictos(c)
    expect(texto).not.toContain('..')
    const revisado = anadirNovedad(e, { tipo: 'actuacion', clase: 'Nota', texto, fecha: HOY }, HOY)
    expect(conflictosSinRevisar(revisado, CLIENTES, EXPEDIENTES)).toEqual([])
  })
  it('avisa si el cliente y la parte contraria son la misma persona', () => {
    expect(buscarConflictos(talleres, talleres.nombre, CLIENTES, [])[0]?.texto).toContain('propio cliente')
  })
})

describe('Agenda', () => {
  it('ordena vencimientos y tareas de los expedientes abiertos', () => {
    expect(construirAgenda(EXPEDIENTES).map((x) => [x.fecha, x.tipo])).toEqual([
      ['2027-02-04', 'tarea'], ['2027-02-11', 'tarea'], ['2027-02-12', 'vencimiento'], ['2027-02-19', 'tarea'], ['2027-03-05', 'vencimiento'],
    ])
    expect(construirAgenda([{ ...contrato, estado: 'cerrado' }])).toEqual([])
    expect(construirAgenda([alternarTarea(despido, despido.tareas[0]!.id, HOY)])).toEqual([])
  })
  it('separa lo atrasado, lo de hoy y lo que viene', () => {
    const grupos = (hoy: string) => agruparAgenda(construirAgenda(EXPEDIENTES), hoy).map((g) => [g.nombre, g.entradas.length])
    expect(grupos(HOY)).toEqual([['Atrasado', 1], ['Próximos 7 días', 2], ['Próximos 30 días', 2]])
    expect(grupos('2027-02-12')).toEqual([['Atrasado', 2], ['Hoy', 1], ['Próximos 7 días', 1], ['Próximos 30 días', 1]])
  })
})
