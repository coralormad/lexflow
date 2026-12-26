import { describe, expect, it } from 'vitest'
import { CLIENTES, CONSULTAS, EXPEDIENTES, HOY } from '../datos/demo'
import { alternarTarea, clienteDeConsulta, coincide, datosDeCliente, datosDeExpediente, editarExpediente, leerCliente, leerExpediente, nuevoExpediente, type FormularioCliente, type FormularioExpediente } from './gestion'
import { construirRadar } from './radar'

const cliente: FormularioCliente = { tipo: 'persona', nombre: ' Eva   Roca ', nif: '', contacto: '', email: '', telefono: '', notas: '' }
const caso: FormularioExpediente = {
  clienteId: CLIENTES[1]!.id, titulo: 'Reclamación', materia: 'Civil', fase: 'Estudio', estado: 'abierto', responsable: 'Clara Montalbán',
  contrario: '', organo: '', procurador: '', cuantia: '1.200,50', fechaLimite: '', asuntoVencimiento: '',
}

describe('Búsqueda', () => {
  const buscar = (q: string) => EXPEDIENTES.filter((e) => coincide(q, datosDeExpediente(e))).map((e) => e.referencia)
  it('ignora tildes, mayúsculas y orden, y exige todas las palabras', () => {
    expect(buscar('LUCIA despido')).toEqual(['2026/0031'])
    expect(buscar('arcon')).toEqual(['2026/0012'])
    expect(buscar('0147')).toEqual(['2025/0147'])
    expect(buscar('lucia herencia')).toEqual([])
    expect(buscar('  ')).toHaveLength(EXPEDIENTES.length)
  })
  it('encuentra un teléfono escrito sin espacios', () => {
    const c = CLIENTES[0]!
    expect(coincide(c.telefono.replace(/\s/g, ''), datosDeCliente(c))).toBe(true)
  })
})

describe('Clientes', () => {
  it('solo exige el nombre y lo limpia', () => {
    expect(leerCliente(cliente, CLIENTES, 'n').valor).toMatchObject({ nombre: 'Eva Roca', contacto: 'Eva Roca' })
    expect(leerCliente({ ...cliente, nombre: ' ' }, [], 'n').errores?.nombre).toBeTruthy()
  })
  it('rechaza datos mal escritos y el NIF de otro cliente, pero no el propio', () => {
    expect(Object.keys(leerCliente({ ...cliente, nif: '12', email: 'eva@', telefono: 'abc' }, [], 'n').errores!)).toEqual(['nif', 'email', 'telefono'])
    const c = CLIENTES[0]!
    const escrito = `${c.nif.slice(0, 1)}-${c.nif.slice(1).toLowerCase()}`
    expect(leerCliente({ ...cliente, nif: escrito }, CLIENTES, 'n').errores?.nif).toContain(c.nombre)
    expect(leerCliente({ ...c, nif: escrito }, CLIENTES, c.id).valor?.nif).toBe(c.nif)
  })
  it('avisa de lo que no cabe en la base de datos', () => {
    expect(leerCliente({ ...cliente, email: `${'a'.repeat(170)}@example.com` }, [], 'n').errores?.email).toContain('160')
    expect(Object.keys(leerExpediente({ ...caso, cuantia: '1000000000000', contrario: 'a'.repeat(1001) }, CLIENTES).errores!)).toEqual(['cuantia', 'contrario'])
    expect(leerExpediente({ ...caso, cuantia: '999.999.999.999,99' }, CLIENTES).valor?.ficha.cuantia).toBe('999999999999.99')
  })
  it('una consulta reutiliza la ficha solo si coincide el correo', () => {
    const c = CONSULTAS[0]!
    expect(clienteDeConsulta(c, CLIENTES).existia).toBe(false)
    expect(clienteDeConsulta({ ...c, email: CLIENTES[1]!.email.toUpperCase() }, CLIENTES).cliente.id).toBe(CLIENTES[1]!.id)
  })
})

describe('Expedientes', () => {
  it('deja la referencia a la base de datos y normaliza el importe', () => {
    const e = nuevoExpediente(leerExpediente(caso, CLIENTES).valor!, HOY)
    expect(e).toMatchObject({ version: 0, referencia: '', ficha: { cuantia: '1200.50', contrario: null } })
  })
  it('explica lo que falta', () => {
    expect(Object.keys(leerExpediente({ ...caso, clienteId: 'x', titulo: '', cuantia: 'mucho', asuntoVencimiento: 'Juicio' }, CLIENTES).errores!)).toEqual(['clienteId', 'titulo', 'cuantia', 'fechaLimite'])
  })
  it('una tarea hecha deja de avisar en el Radar y puede volver a pendiente', () => {
    const e = EXPEDIENTES[1]!
    const tarea = e.tareas[0]!
    const avisa = (x: typeof e) => construirRadar([x], HOY)[0]!.senales.some((s) => s.tipo === 'tarea')
    const hecha = alternarTarea(e, tarea.id, HOY)
    expect([avisa(e), avisa(hecha), avisa(alternarTarea(hecha, tarea.id, HOY))]).toEqual([true, false, true])
    expect(hecha.actuaciones[0]!.texto).toBe(`Tarea hecha: ${tarea.titulo}`)
    expect(e.tareas[0]!.hecha).toBe(false)
  })
  it('registra solo los cambios reales y un expediente cerrado sale del Radar', () => {
    const e = EXPEDIENTES[0]!
    expect(editarExpediente(e, e, HOY).actuaciones).toHaveLength(e.actuaciones.length)
    const cerrado = editarExpediente(e, { ...e, estado: 'cerrado', ficha: { ...e.ficha, procurador: 'Elena Robledo' } }, HOY)
    expect(cerrado.actuaciones.slice(0, 2).map((a) => a.texto)).toEqual(['Expediente cerrado', 'Ficha actualizada. Representación procesal: Elena Robledo'])
    expect(construirRadar([cerrado], HOY)).toEqual([])
  })
})
