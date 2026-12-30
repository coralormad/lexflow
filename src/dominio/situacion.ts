import { construirAgenda, type EntradaAgenda } from './agenda'
import type { Consulta } from './consulta'
import { coincide, datosDeCliente } from './gestion'
import type { Actuacion, Cliente, DocumentoRequerido, Expediente } from './tipos'

/** Anotaciones del despacho que no son una novedad del asunto. */
const INTERNAS = /^(Ficha actualizada|Posible conflicto|Nota:|Tarea |Documento necesario|Documento de nuevo|Se ha deshecho)/

export const esInterna = (a: Actuacion) => INTERNAS.test(a.texto)

/** Subir o leer un archivo queda en la cronología, pero no es algo que haya pasado en el asunto. */
const ARCHIVO = /^Documento (añadido|leído con IA): /

export interface Situacion {
  ultima: Actuacion | null
  faltan: DocumentoRequerido[]
  fechas: EntradaAgenda[]
}

/** Lo que se necesita saber de un asunto cuando llama el cliente. */
export const situacion = (e: Expediente): Situacion => ({
  ultima: e.actuaciones.find((a) => !esInterna(a) && !ARCHIVO.test(a.texto)) ?? null,
  faltan: e.requeridos.filter((r) => !r.recibido),
  fechas: construirAgenda([e]),
})

export interface Llamada {
  clientes: Cliente[]
  consultas: Consulta[]
  /** Expedientes donde quien llama parece ser la parte contraria. */
  contrarios: Expediente[]
}

const telefono = (t: string) => t.replace(/\D/g, '').replace(/^(00)?34(?=\d{9})/, '')

/** Busca a quien llama por su nombre, NIF, correo o teléfono, o por el título o la referencia de su asunto. */
export function buscarLlamada(q: string, clientes: Cliente[], expedientes: Expediente[], consultas: Consulta[]): Llamada {
  if (q.trim().length < 2) return { clientes: [], consultas: [], contrarios: [] }
  const numero = /^[+\d\s().-]+$/.test(q) ? telefono(q) : ''
  const porTelefono = (c: Cliente) => numero.length >= 9 && telefono(c.telefono).startsWith(numero)
  const suyos = (c: Cliente) => expedientes.filter((e) => e.cliente.id === c.id)
  return {
    clientes: clientes
      .filter((c) => porTelefono(c) || coincide(q, datosDeCliente(c)) || suyos(c).some((e) => coincide(q, [e.referencia, e.titulo])))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
    consultas: consultas.filter((c) => coincide(q, [c.nombre, c.email])),
    contrarios: expedientes.filter((e) => e.ficha.contrario && coincide(q, [e.ficha.contrario])),
  }
}
