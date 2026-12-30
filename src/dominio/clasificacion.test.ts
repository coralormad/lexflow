import { describe, expect, it } from 'vitest'
import { CLIENTES, EXPEDIENTES } from '../datos/demo'
import { localizarCita } from './citas'
import { clasificar, clasificarExpediente, posibleDuplicado, sugerirTipo } from './clasificacion'
import { exportarCliente } from './rgpd'
import type { Documento } from './tipos'

const e = EXPEDIENTES[0]!
const doc = (...parrafos: string[]): Documento => ({ ...e.documentos[0]!, paginas: [parrafos] })

describe('Clasificación procesal', () => {
  it('saca el procedimiento de la diligencia con una cita que existe', () => {
    const [c, ...resto] = clasificarExpediente(e)
    expect(resto).toHaveLength(0)
    expect(c).toMatchObject({ procedimiento: 'Procedimiento ordinario', numero: '118/2026', orden: 'Civil', pagina: 1 })
    expect(localizarCita(c!.documento.paginas, c!.cita)).not.toBeNull()
  })
  it('no deduce el orden si no consta o hay dos', () => {
    expect(clasificar(doc('Procedimiento abreviado n.º 12/2026'))).toMatchObject({ numero: '12/2026', orden: null })
    expect(clasificar(doc('Juzgado de lo Penal', 'Juzgado de Primera Instancia', 'Procedimiento abreviado 12/2026'))!.orden).toBeNull()
    expect(clasificar(doc('Juzgado de lo Social n.º 3', 'Despido 45/2026', 'N.I.G. 28079-44-4-2026-0012345'))).toMatchObject({ orden: 'Social', nig: '28079-44-4-2026-0012345' })
  })
  it('sin número al lado no hay procedimiento', () => {
    expect(clasificar(doc('El juicio verbal se celebró. Factura 118/2026'))).toBeNull()
    expect(clasificar(doc())).toBeNull()
  })
  it('sugiere el tipo por el nombre y avisa de un archivo repetido', () => {
    expect(['Decreto de admisión', 'factura-luz 2025', 'DNI Marta', 'Demanda', 'automóvil', 'foto'].map(sugerirTipo)).toEqual(['Notificación judicial', 'Factura', 'Identificación', 'Escrito', 'Otro', 'Otro'])
    const con = { ...e, documentos: [{ ...e.documentos[0]!, tamano: 10, mime: 'application/pdf' }] }
    expect(posibleDuplicado(con, { size: 10, mime: 'application/pdf' })).not.toBeNull()
    expect(posibleDuplicado(e, { size: 10, mime: 'application/pdf' })).toBeNull()
  })
})

describe('Copia de datos de un cliente', () => {
  const con = { ...e, actuaciones: [{ id: 'i', fecha: '2027-01-01', texto: 'Nota: es difícil de tratar' }, ...e.actuaciones] }
  const copia = exportarCliente({ ...CLIENTES[0]!, notas: 'reservado' }, [con, EXPEDIENTES[1]!], '2027-02-08')
  it('lleva lo suyo y nada de otros clientes', () => {
    expect(copia).toContain('Reclamación contractual')
    expect(copia).not.toContain('Lucía')
  })
  it('deja fuera las notas internas y dice cuántas', () => {
    expect(copia).not.toContain('reservado')
    expect(copia).not.toContain('difícil de tratar')
    expect(JSON.parse(copia).omitido).toContain('1 anotación interna de la cronología')
  })
})
