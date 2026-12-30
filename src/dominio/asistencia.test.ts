import { describe, expect, it } from 'vitest'
import { CLIENTES, CONSULTAS, EXPEDIENTES, HOY } from '../datos/demo'
import { leerArchivo } from './archivos'
import { alternarRequerido, anadirNovedad } from './novedades'
import { archivoDeTexto, huecos, PLANTILLAS } from './plantillas'
import { responder, SUGERENCIAS } from './preguntas'
import { buscarLlamada, situacion } from './situacion'
import type { Expediente } from './tipos'

const [contrato, despido, herencia] = EXPEDIENTES as [Expediente, Expediente, Expediente]

describe('Ficha de llamada', () => {
  const buscar = (q: string) => buscarLlamada(q, CLIENTES, EXPEDIENTES, CONSULTAS)
  const ids = (q: string) => buscar(q).clientes.map((c) => c.id)
  it('encuentra a quien llama por nombre, contacto, teléfono con prefijo, referencia o título', () => {
    expect(ids('marta vega')).toEqual(['talleres'])
    expect(ids('+34 600-000-102')).toEqual(['lucia'])
    expect(ids('600000103')).toEqual(['andres'])
    expect(ids('2026/0044')).toEqual(['puertasur'])
    expect(ids('herencia')).toEqual(['andres'])
    expect(ids('a')).toEqual([])
  })
  it('avisa de que llama la parte contraria y no enseña al cliente', () => {
    expect(buscar('Suministros Arcón')).toMatchObject({ clientes: [], contrarios: [{ referencia: '2026/0012' }] })
  })
  it('reconoce a quien escribió desde la web', () => {
    expect(buscar('nerea').consultas).toHaveLength(1)
  })
  it('resume el asunto sin contar las anotaciones internas como novedad', () => {
    const e = anadirNovedad(despido, { tipo: 'actuacion', clase: 'Nota', texto: 'Paga tarde', fecha: HOY }, HOY)
    const s = situacion(anadirNovedad(e, { tipo: 'tarea', titulo: 'Llamar', vence: '2027-02-20' }, HOY))
    expect(s.ultima?.texto).toBe('Nóminas solicitadas a la clienta')
    expect(s.faltan.map((r) => r.nombre)).toEqual(['Últimas doce nóminas'])
    expect(s.fechas.map((f) => f.fecha)).toEqual(['2027-02-04', '2027-02-20'])
  })
  it('lo último que pasó no es subir ni leer un archivo, pero sí recibir un documento', () => {
    const con = (...textos: string[]) => situacion({ ...despido, actuaciones: [...textos.map((texto, i) => ({ id: `n${i}`, fecha: HOY, texto })), ...despido.actuaciones] }).ultima?.texto
    expect(con('Documento leído con IA: decreto', 'Documento añadido: decreto')).toBe('Nóminas solicitadas a la clienta')
    expect(con('Documento recibido: Últimas doce nóminas')).toBe('Documento recibido: Últimas doce nóminas')
  })
})

describe('Asistente del expediente', () => {
  const pregunta = (q: string, e = contrato) => responder(q, e, HOY)
  it('responde a todas las sugerencias en cualquier expediente', () => {
    for (const e of EXPEDIENTES) for (const s of SUGERENCIAS) expect(pregunta(s, e)?.lineas.length).toBeGreaterThan(0)
  })
  it('reconoce la misma pregunta dicha de varias formas', () => {
    for (const q of ['¿Qué falta?', 'que documentos faltan', '¿Falta algo?']) expect(pregunta(q)?.titulo).toBe('Documentos que faltan')
    expect(pregunta('¿Quién es la parte contraria?')?.lineas).toEqual(['Suministros Arcón, S.L.'])
    expect(pregunta('¿De cuánto es la cuantía?', despido)?.lineas[0]).toContain('18.640,00')
    expect(pregunta('¿En qué juzgado está?', despido)?.lineas).toEqual(['Sin registrar'])
    expect(pregunta('¿Hay contradicciones?')?.origen[0]?.destino).toContain('?dato=')
  })
  it('no calcula plazos', () => {
    expect(pregunta('¿Qué plazo tengo para recurrir?')?.lineas.at(-1)).toContain('no calcula plazos')
  })
  it('busca lo demás en el expediente, con su página, y reconoce que no lo sabe', () => {
    expect(pregunta('¿Cuándo se presentó la demanda?')).toMatchObject({ lineas: ['16 nov 2026: Demanda presentada'] })
    expect(pregunta('certificados bancarios')?.lineas.some((l) => l.includes('pág. '))).toBe(true)
    expect(pregunta('¿Cuándo es el juicio?', herencia)).toBeNull()
    expect(pregunta('¿?')).toBeNull()
    expect(pregunta('¿Y esto?')).toBeNull()
  })
})

describe('Plantillas', () => {
  const de = (id: string, e: Expediente) => PLANTILLAS.find((p) => p.id === id)!.componer(e, HOY)
  it('nunca deja un dato vacío sin señalar', () => {
    for (const e of EXPEDIENTES) for (const p of PLANTILLAS) {
      const t = p.componer(e, HOY)
      expect(`${t.asunto}${t.cuerpo}`).not.toMatch(/null|undefined|Sin registrar/)
      expect(huecos(t.cuerpo).length).toBeGreaterThan(0)
    }
  })
  it('usa los datos de la ficha y marca lo que falta', () => {
    expect(de('reclamacion', contrato).cuerpo).toContain('Suministros Arcón, S.L.')
    expect(de('reclamacion', herencia).cuerpo).toContain('[COMPLETAR: parte contraria]')
    expect(de('aportacion', herencia).cuerpo).toMatch(/^AL \[COMPLETAR: órgano judicial\]/)
    expect(de('aportacion', contrato).cuerpo).toContain('8 de febrero de 2027')
  })
  it('solo aporta lo recibido y solo reclama lo que falta', () => {
    expect(de('recordatorio', despido).cuerpo).toContain('- Últimas doce nóminas')
    expect(de('aportacion', despido).cuerpo).not.toContain('nóminas')
    const recibido = alternarRequerido(despido, despido.requeridos[0]!.id, HOY)
    expect(de('aportacion', recibido).cuerpo).toContain('- Últimas doce nóminas')
    expect(de('estado', recibido).cuerpo).not.toContain('nóminas')
  })
  it('se guarda como un archivo admitido que conserva las tildes', async () => {
    const archivo = archivoDeTexto({ asunto: 'Reunión', cuerpo: 'Mañana\nSí' })
    expect(leerArchivo(archivo)).toMatchObject({ mime: 'text/plain' })
    expect([...new Uint8Array(await archivo.arrayBuffer())].slice(0, 3)).toEqual([0xef, 0xbb, 0xbf])
  })
})
