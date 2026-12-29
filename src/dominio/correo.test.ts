import { describe, expect, it } from 'vitest'
import { enlaceCorreo, esServicio, SERVICIOS, type Servicio } from './correo'

const correo = { para: 'ana@example.com', asunto: 'Cita & documentos', texto: 'Hola, Ana:\n\n¿Puede venir? 100 % + IVA' }
const servicios = Object.keys(SERVICIOS) as Servicio[]

describe('abrir el correo preparado', () => {
  it.each(servicios)('%s recibe destinatario, asunto y texto completos', (s) => {
    const { href, pegar } = enlaceCorreo(s, correo)
    const url = new URL(href)
    const datos = Object.fromEntries(url.searchParams)
    expect(pegar).toBe(false)
    expect(s === 'equipo' ? url.pathname : datos.to).toBe(correo.para)
    expect(datos.su ?? datos.subject).toBe(correo.asunto)
    expect(datos.body).toBe(correo.texto.replaceAll('\n', '\r\n'))
    // Outlook enseña los «+» tal cual: los espacios van como %20.
    expect(href).not.toContain('+')
  })

  it.each(servicios)('%s: un correo manipulado no añade destinatarios', (s) => {
    const url = new URL(enlaceCorreo(s, { para: 'a@example.com?bcc=x@example.com&cc=y@example.com', texto: 'Hola' }).href)
    expect(url.searchParams.has('bcc') || url.searchParams.has('cc')).toBe(false)
  })

  it.each(servicios)('%s: si el texto no cabe, no se envía cortado', (s) => {
    const { href, pegar } = enlaceCorreo(s, { ...correo, texto: 'ñ'.repeat(8000) })
    expect(pegar).toBe(true)
    expect(href).not.toContain('body=')
    expect(href.length).toBeLessThan(500)
  })

  it('sin asunto ni texto, solo el destinatario', () => {
    expect(enlaceCorreo('equipo', { para: 'ana@example.com' }).href).toBe('mailto:ana@example.com')
  })

  it('no acepta una preferencia desconocida', () => {
    expect(['gmail', 'otro', 'toString', null].map(esServicio)).toEqual([true, false, false, false])
  })
})
