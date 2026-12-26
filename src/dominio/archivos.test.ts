import { describe, expect, it } from 'vitest'
import { EXPEDIENTES, HOY } from '../datos/demo'
import { anadirDocumento, leerArchivo } from './archivos'
import { calcularSenales } from './radar'

describe('Archivos', () => {
  it('reconoce el formato por la extensión y propone un título', () => {
    expect(leerArchivo({ name: 'Certificado_banco 2025.PDF', size: 10 })).toEqual({ extension: 'pdf', mime: 'application/pdf', titulo: 'Certificado banco 2025' })
  })
  it.each([['virus.exe', 10], ['sinextension', 10], ['.pdf', 10], ['a.constructor', 10], ['vacio.pdf', 0], ['grande.pdf', 21 * 1024 * 1024]])('rechaza %s', (name, size) => {
    expect(leerArchivo({ name, size })).toHaveProperty('error')
  })
  it('da por recibido el documento que cubre y el Radar deja de pedirlo', () => {
    const e = EXPEDIENTES[0]!
    const nuevo = anadirDocumento(e, { titulo: 'Certificados', tipo: 'Informe', requerido: 'r1' }, { id: 'n', ruta: 'a/b/n.pdf', mime: 'application/pdf', tamano: 1 }, HOY)
    expect(nuevo.documentos).toHaveLength(e.documentos.length + 1)
    expect(calcularSenales(nuevo, HOY).some((s) => s.tipo === 'documentacion')).toBe(false)
  })
})
