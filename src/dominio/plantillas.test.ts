import { describe, expect, it } from 'vitest'
import { EXPEDIENTES, HOY } from '../datos/demo'
import { huecos, PLANTILLAS } from './plantillas'
import type { Documento, Expediente } from './tipos'

const e = EXPEDIENTES[0]!
const escrito = (x: Expediente) => PLANTILLAS.find((p) => p.id === 'aportacion')!.componer(x, HOY).cuerpo
const con = (...textos: string[]): Expediente => ({ ...e, documentos: textos.map((t, i): Documento => ({ ...e.documentos[0]!, id: `d${i}`, paginas: [[t]], extracciones: [] })) })

describe('número de autos en el escrito de aportación', () => {
  it('lo toma del documento que lo nombra', () => {
    expect(escrito(con('Procedimiento ordinario 118/2026'))).toContain('\nProcedimiento ordinario 118/2026\n')
    expect(escrito(con('Juicio verbal n.º 45/2026'))).toContain('\nProcedimiento: Juicio verbal 45/2026\n')
  })
  it('deja el hueco si no consta o si hay varios', () => {
    for (const x of [con(), con('Hemos recibido su escrito.'), con('Juicio verbal 45/2026', 'Procedimiento ordinario 118/2026')]) {
      expect(huecos(escrito(x))).toContain('[COMPLETAR: número de autos]')
    }
  })
  it('no rellena lo que decide el abogado', () => {
    expect(huecos(escrito(con('Procedimiento ordinario 118/2026')))).toEqual(expect.arrayContaining(['[COMPLETAR: qué demuestran]', '[COMPLETAR: ciudad]', '[COMPLETAR: firmas]']))
  })
})
