import { ETIQUETAS, leerValor, mostrarValor } from './formato'
import { correoValido, type Consulta } from './consulta'
import type { Actuacion, CampoFicha, Cliente, Expediente } from './tipos'

export const MATERIAS = ['Administrativo', 'Civil', 'Familia', 'Fiscal', 'Inmobiliario', 'Laboral', 'Mercantil', 'Penal', 'Sucesiones']
export const FASES = ['Estudio', 'Negociación', 'Redacción', 'Conciliación', 'Primera instancia', 'Recurso', 'Ejecución']

export type Errores<T> = Partial<Record<keyof T, string>>
export type Resultado<T, F> = { valor: T; errores?: undefined } | { valor?: undefined; errores: Errores<F> }

export const plegar = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Encuentra cada palabra en cualquier dato, sin distinguir tildes ni mayúsculas. */
export function coincide(busqueda: string, datos: string[]) {
  const texto = plegar(datos.join(' \n '))
  return plegar(busqueda).split(/\s+/).every((palabra) => texto.includes(palabra))
}

export const datosDeCliente = (c: Cliente) => [c.nombre, c.contacto, c.nif, c.email, c.telefono, c.telefono.replace(/\D/g, '')]

export const datosDeExpediente = (e: Expediente) =>
  [e.referencia, e.titulo, e.cliente.nombre, e.cliente.nif, e.ficha.contrario ?? '', e.materia, e.fase, e.responsable]

export type FormularioCliente = Omit<Cliente, 'id'>

/** El mismo máximo que tienen los datos leídos de un documento. */
const LARGO_FICHA = 1000
const demasiadoLargo = (n: number) => `Usa ${n} caracteres como máximo`

export function leerCliente(f: FormularioCliente, existentes: Cliente[], id: string): Resultado<Cliente, FormularioCliente> {
  const c: Cliente = {
    id,
    tipo: f.tipo,
    nombre: f.nombre.trim().replace(/\s+/g, ' '),
    nif: f.nif.replace(/[\s.-]/g, '').toUpperCase(),
    contacto: f.contacto.trim(),
    email: f.email.trim(),
    telefono: f.telefono.trim(),
    notas: f.notas.trim(),
  }
  const errores: Errores<FormularioCliente> = {}
  if (!c.nombre) errores.nombre = c.tipo === 'empresa' ? 'Escribe la razón social' : 'Escribe el nombre y los apellidos'
  else if (c.nombre.length > 160) errores.nombre = demasiadoLargo(160)
  if (c.contacto.length > 160) errores.contacto = demasiadoLargo(160)
  if (c.nif && !/^[0-9A-Z]{9}$/.test(c.nif)) errores.nif = 'El NIF tiene 9 letras y números, por ejemplo B00000001'
  const repetido = c.nif && existentes.find((x) => x.id !== id && x.nif === c.nif)
  if (repetido) errores.nif = `Este NIF ya está en la ficha de ${repetido.nombre}`
  if (c.email && !correoValido(c.email)) errores.email = 'Escribe un correo completo, por ejemplo nombre@example.com'
  else if (c.email.length > 160) errores.email = demasiadoLargo(160)
  if (c.telefono && !/^\+?[\d\s()-]{6,40}$/.test(c.telefono)) errores.telefono = 'Escribe un teléfono con números, por ejemplo 600 000 000'
  if (c.notas.length > 4000) errores.notas = demasiadoLargo(4000)
  if (Object.keys(errores).length) return { errores }
  if (c.tipo === 'persona' || !c.contacto) c.contacto = c.nombre
  return { valor: c }
}

export interface FormularioExpediente {
  clienteId: string
  titulo: string
  materia: string
  fase: string
  estado: Expediente['estado']
  responsable: string
  contrario: string
  organo: string
  procurador: string
  cuantia: string
  fechaLimite: string
  asuntoVencimiento: string
}

export type DatosExpediente = Pick<Expediente, 'cliente' | 'titulo' | 'materia' | 'fase' | 'estado' | 'responsable' | 'ficha' | 'asuntoVencimiento'>

export function leerExpediente(f: FormularioExpediente, clientes: Cliente[]): Resultado<DatosExpediente, FormularioExpediente> {
  const errores: Errores<FormularioExpediente> = {}
  const cliente = clientes.find((c) => c.id === f.clienteId)
  const titulo = f.titulo.trim().replace(/\s+/g, ' ')
  const cuantia = leerValor('cuantia', f.cuantia)
  const fechaLimite = leerValor('fechaLimite', f.fechaLimite)
  const asuntoVencimiento = f.asuntoVencimiento.trim() || null
  if (!cliente) errores.clienteId = 'Elige el cliente'
  if (!titulo) errores.titulo = 'Escribe un título, por ejemplo Reclamación de cantidad'
  else if (titulo.length > 160) errores.titulo = demasiadoLargo(160)
  if (f.cuantia.trim() && cuantia === null) errores.cuantia = 'Escribe un importe, por ejemplo 42.800,00'
  if (f.fechaLimite && fechaLimite === null) errores.fechaLimite = 'Elige una fecha completa'
  if (asuntoVencimiento && !f.fechaLimite) errores.fechaLimite = 'Indica la fecha de este vencimiento'
  for (const campo of ['contrario', 'organo', 'procurador', 'asuntoVencimiento'] as const) if (f[campo].trim().length > LARGO_FICHA) errores[campo] = demasiadoLargo(LARGO_FICHA)
  if (!cliente || Object.keys(errores).length) return { errores }
  return {
    valor: {
      cliente, titulo, materia: f.materia, fase: f.fase, estado: f.estado, responsable: f.responsable, asuntoVencimiento,
      ficha: { cuantia, fechaLimite, contrario: f.contrario.trim() || null, organo: f.organo.trim() || null, procurador: f.procurador.trim() || null },
    },
  }
}

export const actuacion = (fecha: string, texto: string): Actuacion => ({ id: crypto.randomUUID(), fecha, texto })

export function nuevoExpediente(d: DatosExpediente, hoy: string): Expediente {
  return {
    ...d, id: crypto.randomUUID(), referencia: '', version: 0, requeridos: [], documentos: [], tareas: [], borrador: null,
    actuaciones: [actuacion(hoy, 'Expediente abierto')],
  }
}

/** Una fecha cambiada conserva la anterior: hay que poder saber qué se creía antes. */
export const anotarFecha = (nueva: string | null, anterior: string | null) =>
  `${ETIQUETAS.fechaLimite}: ${mostrarValor('fechaLimite', nueva)}${anterior ? ` (antes, ${mostrarValor('fechaLimite', anterior)})` : ''}`

/** Aplica los cambios y deja en la cronología lo que ha cambiado de verdad. */
export function editarExpediente(e: Expediente, d: DatosExpediente, hoy: string): Expediente {
  const cambios = (Object.keys(d.ficha) as CampoFicha[])
    .filter((c) => d.ficha[c] !== e.ficha[c])
    .map((c) => (c === 'fechaLimite' ? anotarFecha(d.ficha[c], e.ficha[c]) : `${ETIQUETAS[c]}: ${mostrarValor(c, d.ficha[c])}`))
  if (d.asuntoVencimiento !== e.asuntoVencimiento) cambios.push(`Qué vence: ${d.asuntoVencimiento ?? 'Sin registrar'}${e.asuntoVencimiento ? ` (antes, ${e.asuntoVencimiento})` : ''}`)
  if (d.cliente.id !== e.cliente.id) cambios.push(`Cliente: ${d.cliente.nombre}`)
  if (d.fase !== e.fase) cambios.push(`Fase: ${d.fase}`)
  if (d.responsable !== e.responsable) cambios.push(`Responsable: ${d.responsable}`)
  const nuevas = []
  if (d.estado !== e.estado) nuevas.push(actuacion(hoy, d.estado === 'cerrado' ? 'Expediente cerrado' : 'Expediente reabierto'))
  if (cambios.length) nuevas.push(actuacion(hoy, `Ficha actualizada. ${cambios.join('. ')}`))
  return { ...e, ...d, actuaciones: [...nuevas, ...e.actuaciones] }
}

/** La marca como hecha o la devuelve a pendiente. La cronología conserva los dos pasos. */
export function alternarTarea(e: Expediente, id: string, hoy: string): Expediente {
  const tarea = e.tareas.find((t) => t.id === id)
  if (!tarea) return e
  const hecha = !tarea.hecha
  return {
    ...e,
    tareas: e.tareas.map((t) => (t.id === id ? { ...t, hecha } : t)),
    actuaciones: [actuacion(hoy, `${hecha ? 'Tarea hecha' : 'Tarea de nuevo pendiente'}: ${tarea.titulo}`), ...e.actuaciones],
  }
}

/** Reutiliza la ficha si el correo ya es de un cliente; si no, prepara una nueva. */
export function clienteDeConsulta(c: Consulta, clientes: Cliente[]): { cliente: Cliente; existia: boolean } {
  const previo = clientes.find((x) => x.email && x.email.toLowerCase() === c.email.trim().toLowerCase())
  if (previo) return { cliente: previo, existia: true }
  return {
    existia: false,
    cliente: { id: crypto.randomUUID(), tipo: 'persona', nombre: c.nombre, contacto: c.nombre, nif: '', email: c.email, telefono: '', notas: '' },
  }
}
