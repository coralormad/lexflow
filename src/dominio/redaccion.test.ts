import { describe, expect, it } from 'vitest'
import { EXPEDIENTES } from '../datos/demo'
import { huecos } from './plantillas'
import { componerCorreo, comprobar, fuente } from './redaccion'

const ORIGEN = `Juicio verbal 2026/0012 contra Transportes Ribera SL
42800.00
2027-02-12
Se da un plazo de diez días para presentar el contrato
Reunión el 15 de marzo a las 16:00
El juzgado cita el artículo 440 de la Ley de Enjuiciamiento Civil`
const quitados = (t: string) => comprobar(t, ORIGEN).quitados

describe('comprobar un correo escrito con IA', () => {
  it.each([
    'La vista es el 12 de febrero de 2027.',
    'La vista es el viernes, 12 de febrero.',
    'La vista es el 12/02/2027.',
    'Reclamamos 42.800,00 € en el expediente 2026/0012.',
    'Reclamamos 42.800 euros.',
    'Tiene 10 días para presentar el contrato.',
    'Le esperamos el 15 de marzo a las 16:00.',
    'El juzgado menciona el artículo 440 de la Ley de Enjuiciamiento Civil.',
    'Necesitamos:\n1. El contrato\n2. Las facturas',
    'Falta [COMPLETAR: fecha de la vista, 3 opciones].',
  ])('respeta lo que consta: %s', (t) => {
    expect(comprobar(t, ORIGEN)).toEqual({ texto: t, quitados: [], nombres: [] })
  })

  it.each([
    ['La vista es el 13 de febrero de 2027.', '13 de febrero de 2027'],
    ['La vista es el 12 de febrero de 2028.', '12 de febrero de 2028'],
    ['La vista es el lunes 12 de febrero de 2027.', 'lunes 12 de febrero de 2027'],
    ['Venga el 14/02/2027.', '14/02/2027'],
    ['Reclamamos 42.900,00 €.', '42.900,00'],
    ['Le costará dos mil euros.', 'dos mil euros'],
    ['Tiene veinte días para recurrir.', 'veinte días'],
    ['Tardará un mes.', 'un mes'],
    ['Se resolverá en 3 semanas.', '3 semanas'],
    ['Lo permite el artículo 1124 del Código Civil.', 'artículo 1124 del Código Civil'],
    ['Lo dice la STS 45/2020.', 'STS 45/2020'],
    ['Con el 21 % de recargo.', '21'],
  ])('quita lo que no consta: %s', (t, dato) => {
    const r = comprobar(t, ORIGEN)
    expect(r.quitados).toEqual([dato])
    expect(r.texto).not.toContain(dato)
    expect(huecos(r.texto)).toHaveLength(1)
  })

  it('no avisa de la primera palabra de un párrafo ni de organismos corrientes', () => {
    expect(comprobar('Necesitamos:\n\n- Últimas nóminas\n\nPor favor, tráigalas.\n\nPedro vendrá con la nota del Registro de la Propiedad de Valdeluna.', '').nombres).toEqual(['Valdeluna'])
  })
  it('avisa de los nombres que no constan sin quitarlos', () => {
    const r = comprobar('Hemos hablado con Transportes Ribera y con Marta Olmedo. Mañana le llamamos.', ORIGEN)
    expect(r.nombres).toEqual(['Marta Olmedo'])
    expect(r.texto).toContain('Marta Olmedo')
  })

  it('no confunde palabras corrientes con plazos o importes', () => {
    expect(quitados('Es una buena noticia y ya no hay que esperar más días. Un mensaje suyo basta.')).toEqual([])
  })
})

describe('componer el correo', () => {
  const e = { ...EXPEDIENTES[0]!, actuaciones: [{ id: 'n', fecha: '2027-01-02', texto: 'Nota: el cliente aceptaría 9.999 euros' }] }

  it('lo interno no cuenta como dato conocido', () => {
    expect(fuente(e)).not.toContain('9.999')
    expect(componerCorreo(e, { asunto: 'Su asunto', cuerpo: 'Aceptaría 9.999 euros.' }).quitados).toEqual(['9.999'])
  })

  it('lo que el cliente contó en la web tampoco', () => {
    const web = { ...e, actuaciones: [{ id: 'r', fecha: '2027-01-02', texto: 'Relato del cliente: «Me deben 7.777 euros»' }] }
    expect(fuente(web)).not.toContain('7.777')
  })

  it('lo que indica el abogado sí', () => {
    expect(componerCorreo(e, { asunto: 'Reunión', cuerpo: 'Le esperamos el 3 de marzo a las 11:30.' }, 'cítale el 3 de marzo a las 11:30').quitados).toEqual([])
  })

  it('pone el saludo y la firma una sola vez', () => {
    const { correo } = componerCorreo(e, { asunto: 'Su asunto', cuerpo: 'Estimado cliente:\n\nTodo sigue igual.\n\nUn cordial saludo,\nEl despacho' })
    expect(correo.cuerpo).toBe(`Hola, ${e.cliente.contacto}:\n\nTodo sigue igual.\n\nUn saludo,\n${e.responsable}`)
  })
})
