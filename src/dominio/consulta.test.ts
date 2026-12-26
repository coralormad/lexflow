import { describe, expect, it } from 'vitest'
import { CLIENTES, CONSULTAS, HOY } from '../datos/demo'
import { abrirExpediente, ASUNTOS, correoValido, resumir } from './consulta'
import { calcularSenales, siguienteActuacion } from './radar'

const c = CONSULTAS[0]!

describe('Consulta', () => {
  it('no repite identificadores dentro de cada asunto', () => {
    for (const a of ASUNTOS) {
      expect(new Set(a.preguntas.map((p) => p.id)).size).toBe(a.preguntas.length)
      expect(new Set(a.documentos.map((d) => d.id)).size).toBe(a.documentos.length)
    }
  })

  it('separa lo que tiene y lo que falta, y conserva el relato literal', () => {
    const r = resumir(c)
    expect(r.tiene.map((d) => d.id)).toEqual(['mensajes', 'pagos'])
    expect(r.faltan).toHaveLength(4)
    expect(r.relato).toBe(c.relato)
    expect(r.urgencias).toEqual([])
  })

  it('marca lo urgente y no inventa respuestas', () => {
    const r = resumir({ asunto: 'laboral', respuestas: { hecho: 'Me han despedido' }, relato: 'x', tiene: [] })
    expect(r.urgencias).toHaveLength(1)
    expect(r.hechos.filter((h) => h.respuesta === 'Sin responder')).toHaveLength(3)
  })

  it('abre un expediente sin dar nada por recibido y el Radar pide la documentación', () => {
    const e = abrirExpediente(c, CLIENTES[0]!, HOY, 'Clara Montalbán')
    expect(e).toMatchObject({ referencia: '', version: 0 })
    expect(e.requeridos.every((d) => !d.recibido && !d.solicitadoEl)).toBe(true)
    expect(e.borrador?.aprobado).toBe(false)
    expect(siguienteActuacion(e, calcularSenales(e, HOY))?.tipo).toBe('borrador')
  })

  it('conserva la urgencia como tarea de hoy y la muestra en el Radar', () => {
    const e = abrirExpediente({ ...c, asunto: 'laboral', respuestas: { hecho: 'Me han despedido' } }, CLIENTES[0]!, HOY, 'x')
    expect(e.tareas.map((t) => t.vence)).toEqual([HOY])
    expect(calcularSenales(e, HOY).find((s) => s.tipo === 'tarea')?.texto).toContain('Tarea para hoy: Despido')
  })

  it('valida el correo', () => {
    expect(correoValido('a@example.com')).toBe(true)
    expect(correoValido('a@example')).toBe(false)
  })
})
