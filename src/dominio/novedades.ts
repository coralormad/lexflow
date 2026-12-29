import { actuacion, type Errores, type Resultado } from './gestion'
import type { Actuacion, Expediente } from './tipos'

export const CLASES_ACTUACION = ['Llamada', 'Correo', 'Reunión', 'Vista', 'Escrito', 'Nota']

/** Un contacto lleva resultado; una vista, un escrito o una nota, no. */
export const RESULTADOS: Record<string, string[]> = {
  Llamada: ['Contesta', 'No contesta', 'Mensaje dejado', 'Pide que le llamen'],
  Correo: ['Enviado', 'Recibido'],
  Reunión: ['Celebrada', 'Aplazada', 'No acude'],
}

/** Lo que el abogado añade a mano a un expediente. */
export type Novedad =
  | { tipo: 'actuacion'; clase: string; texto: string; fecha: string; resultado?: string; seguimiento?: string }
  | { tipo: 'tarea'; titulo: string; vence: string }
  | { tipo: 'documento'; nombre: string }

/** `seguimiento` es la fecha, opcional, para volver a contactar. */
export interface FormularioNovedad { clase: string; detalle: string; dia: string; resultado: string; seguimiento: string }

const LARGOS = { actuacion: 4000, tarea: 300, documento: 200 }
const VACIOS = {
  actuacion: 'Escribe qué ha pasado, por ejemplo «Pide saber la fecha del juicio»',
  tarea: 'Escribe qué hay que hacer',
  documento: 'Escribe qué documento falta',
}

const fechaPosible = (f: string) => /^\d{4}-\d{2}-\d{2}$/.test(f) && f >= '2000-01-01' && f <= '2100-12-31'

export function leerNovedad(tipo: Novedad['tipo'], f: FormularioNovedad, e: Expediente, hoy: string): Resultado<Novedad, FormularioNovedad> {
  const errores: Errores<FormularioNovedad> = {}
  const texto = tipo === 'actuacion' ? f.detalle.trim() : f.detalle.trim().replace(/\s+/g, ' ')
  const resultados = tipo === 'actuacion' ? RESULTADOS[f.clase] : undefined
  if (resultados && !resultados.includes(f.resultado)) errores.resultado = 'Elige el resultado'
  // Una llamada sin respuesta no necesita más explicación.
  if (!texto && !resultados) errores.detalle = VACIOS[tipo]
  else if (texto.length > LARGOS[tipo]) errores.detalle = `Usa ${LARGOS[tipo]} caracteres como máximo`
  else if (tipo === 'documento' && e.requeridos.some((r) => !r.recibido && r.nombre.toLowerCase() === texto.toLowerCase())) errores.detalle = 'Ese documento ya está en la lista'
  if (tipo !== 'documento' && !fechaPosible(f.dia)) errores.dia = 'Elige una fecha completa'
  else if (tipo === 'actuacion' && f.dia > hoy) errores.dia = 'La cronología recoge lo que ya ha pasado. Para algo futuro, crea una tarea.'
  const seguimiento = resultados && e.estado === 'abierto' ? f.seguimiento : ''
  if (seguimiento && !fechaPosible(seguimiento)) errores.seguimiento = 'Elige una fecha completa'
  else if (seguimiento && seguimiento < hoy) errores.seguimiento = 'Elige hoy o una fecha posterior'
  if (Object.keys(errores).length) return { errores }
  if (tipo === 'actuacion') return { valor: { tipo, clase: f.clase, texto, fecha: f.dia, ...(resultados && { resultado: f.resultado }), ...(seguimiento && { seguimiento }) } }
  if (tipo === 'tarea') return { valor: { tipo, titulo: texto, vence: f.dia } }
  return { valor: { tipo, nombre: texto } }
}

/** La cronología va de lo más nuevo a lo más antiguo, también si se anota algo de otro día. */
function intercalar(lista: Actuacion[], nueva: Actuacion) {
  const i = lista.findIndex((a) => a.fecha <= nueva.fecha)
  return i < 0 ? [...lista, nueva] : [...lista.slice(0, i), nueva, ...lista.slice(i)]
}

const DESPEDIDA = '\n\nUn saludo,'

/** Deja listo el mensaje para pedir el documento. Uno sin aprobar se completa; uno ya aprobado no se reutiliza. */
function borradorCon(e: Expediente, nombre: string): Expediente['borrador'] {
  if (e.borrador && !e.borrador.aprobado) {
    const { texto } = e.borrador
    const i = texto.lastIndexOf(DESPEDIDA)
    const frase = `\n\nTambién necesitamos: ${nombre}.`
    const nuevo = i < 0 ? texto + frase : texto.slice(0, i) + frase + texto.slice(i)
    return nuevo.length > 8000 ? e.borrador : { ...e.borrador, texto: nuevo }
  }
  const nombres = [...e.requeridos.filter((r) => !r.recibido && !r.solicitadoEl).map((r) => r.nombre), nombre]
  return {
    asunto: `Documentación necesaria para su expediente ${e.referencia}`,
    texto: `Hola, ${e.cliente.contacto}:\n\nPara avanzar con su asunto necesitamos:\n${nombres.map((n) => `- ${n}`).join('\n')}\n\nSi tiene alguna dificultad para conseguirlo, avísenos.${DESPEDIDA}\n${e.responsable}`.slice(0, 8000),
    aprobado: false,
  }
}

export function anadirNovedad(e: Expediente, n: Novedad, hoy: string): Expediente {
  if (n.tipo === 'actuacion') {
    const titulo = n.resultado ? `${n.clase} (${n.resultado.toLowerCase()})` : n.clase
    const anotado = { ...e, actuaciones: intercalar(e.actuaciones, actuacion(n.fecha, n.texto ? `${titulo}: ${n.texto}` : titulo)) }
    // Sin el nombre: el título de las tareas sale hacia Google Calendar y la descarga de la agenda.
    return n.seguimiento ? anadirNovedad(anotado, { tipo: 'tarea', titulo: 'Volver a contactar con el cliente', vence: n.seguimiento }, hoy) : anotado
  }
  if (n.tipo === 'tarea') {
    return {
      ...e,
      tareas: [...e.tareas, { id: crypto.randomUUID(), titulo: n.titulo, vence: n.vence, hecha: false }],
      actuaciones: [actuacion(hoy, `Tarea creada: ${n.titulo}`), ...e.actuaciones],
    }
  }
  return {
    ...e,
    requeridos: [...e.requeridos, { id: crypto.randomUUID(), nombre: n.nombre, recibido: false, solicitadoEl: null }],
    borrador: borradorCon(e, n.nombre),
    actuaciones: [actuacion(hoy, `Documento necesario: ${n.nombre}`), ...e.actuaciones],
  }
}

/** Para lo que llega en papel o ya está dentro de otro archivo. */
export function alternarRequerido(e: Expediente, id: string, hoy: string): Expediente {
  const r = e.requeridos.find((x) => x.id === id)
  if (!r) return e
  return {
    ...e,
    requeridos: e.requeridos.map((x) => (x.id === id ? { ...x, recibido: !x.recibido } : x)),
    actuaciones: [actuacion(hoy, `${r.recibido ? 'Documento de nuevo pendiente' : 'Documento recibido'}: ${r.nombre}`), ...e.actuaciones],
  }
}
