import { describe, expect, it } from 'vitest'
import { CLIENTES, CONSULTAS, EXPEDIENTES } from '../datos/demo'
import { construirAgenda, type EntradaAgenda } from './agenda'
import { buscarTodo, MAXIMO } from './busqueda'
import { crearCalendario } from './calendario'

const buscar = (q: string) => buscarTodo(q, CLIENTES, EXPEDIENTES, CONSULTAS)
const grupo = (q: string, nombre: string) => buscar(q).find((g) => g.nombre === nombre)

describe('Buscador general', () => {
  it('reúne el cliente, sus expedientes y sus documentos', () => {
    expect(buscar('talleres norte').map((g) => g.nombre)).toEqual(['Expedientes', 'Clientes', 'Documentos'])
    expect(grupo('nerea', 'Consultas')?.total).toBe(1)
  })
  it('busca dentro de los documentos leídos y dice la página', () => {
    const [d] = grupo('certificados bancarios', 'Documentos')!.resultados
    expect(d).toMatchObject({ titulo: 'Diligencia de ordenación', pista: expect.stringMatching(/^Pág\. 1: «.*certificados bancarios/) })
    expect(d!.destino).toMatch(/\/documentos\//)
  })
  it('un documento sin texto lleva a la lista de su expediente', () => {
    expect(grupo('contrato de suministro', 'Documentos')!.resultados[0]!.destino).toMatch(/#documentos$/)
  })
  it('pone primero lo que empieza por lo escrito, limita la lista y conserva el total', () => {
    const muchos = Array.from({ length: 8 }, (_, i) => ({ ...CLIENTES[0]!, id: `c${i}`, nombre: i === 7 ? 'Zeta Uno' : `Grupo Zeta ${i}` }))
    const [g] = buscarTodo('zeta', muchos, [], [])
    expect(g).toMatchObject({ total: 8, resultados: { length: MAXIMO } })
    expect(g!.resultados[0]!.titulo).toBe('Zeta Uno')
  })
  it('no busca con una letra ni inventa resultados', () => {
    expect(buscar('a')).toEqual([])
    expect(buscar('zzzz')).toEqual([])
  })
})

describe('Agenda para el calendario', () => {
  const entradas = construirAgenda(EXPEDIENTES)
  const ics = crearCalendario(entradas, new Date('2027-02-08T09:30:00Z'))
  it('crea un día completo por cada entrada', () => {
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(entradas.length)
    expect(ics).toContain('DTSTAMP:20270208T093000Z')
    expect(ics).toContain('DTSTART;VALUE=DATE:20270212\r\nDTEND;VALUE=DATE:20270213')
  })
  it('no lleva el nombre del cliente', () => {
    for (const c of CLIENTES) expect(ics.replaceAll('\r\n ', '')).not.toContain(c.nombre)
  })
  it('escapa los signos, corta las líneas largas sin romper letras y pasa de año', () => {
    const x: EntradaAgenda = { ...entradas[0]!, fecha: '2027-12-31', texto: `Vista; sala 2, planta 1\nEND:VEVENT ${'ñ€😀'.repeat(40)}` }
    const texto = crearCalendario([x], new Date())
    expect(texto.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true)
    expect(texto.match(/^END:VEVENT/gm)).toHaveLength(1)
    const unido = texto.replaceAll('\r\n ', '')
    expect(unido).toContain('Vista\\; sala 2\\, planta 1\\nEND')
    expect(unido).toContain('ñ€😀'.repeat(40))
    expect(unido).toContain('DTEND;VALUE=DATE:20280101')
  })
})
