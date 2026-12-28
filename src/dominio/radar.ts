import { esContradiccion, localizarCita } from './citas'
import { diasEntre, ETIQUETAS, fechaCorta, mostrarValor } from './formato'
import { DIAS_AVISO, enDias as dias, estadoPlazo, textoPlazo, type EstadoPlazo } from './plazos'
import type { Expediente } from './tipos'

export type TipoSenal = 'vencimiento' | 'contradiccion' | 'documentacion' | 'tarea' | 'inactividad'

export interface Senal {
  tipo: TipoSenal
  texto: string
  evidencia: string
  puntos: number
  /** Regla que explica los puntos, en palabras del abogado. */
  regla: string
  enlace?: string
  /** Solo en lo que tiene fecha: decide el color. */
  estado?: EstadoPlazo
}

export type Accion =
  | { tipo: 'borrador'; recomendacion: string; texto: string }
  | { tipo: 'enlace'; recomendacion: string; texto: string; destino: string }

export const DIAS_INACTIVIDAD = 30

/** Con muchos nombres enseña los primeros: la lista completa está en el expediente. */
const enumerar = (nombres: string[]) =>
  nombres.length > 4 ? `${nombres.slice(0, 3).join(', ')} y ${nombres.length - 3} documentos más` : nombres.join(', ')

export function calcularSenales(e: Expediente, hoy: string): Senal[] {
  const senales: Senal[] = []
  const limite = e.ficha.fechaLimite
  const faltan = limite ? diasEntre(hoy, limite) : null
  const vencePronto = faltan !== null && faltan <= DIAS_AVISO

  if (limite && faltan !== null && vencePronto) {
    senales.push({
      tipo: 'vencimiento',
      texto: textoPlazo(limite, hoy),
      evidencia: `${e.asuntoVencimiento ?? 'Vencimiento registrado'}, ${fechaCorta(limite)}`,
      puntos: faltan < 0 ? 6 : 4,
      regla: faltan < 0 ? 'Vencimiento superado' : `Vence en ${DIAS_AVISO} días o menos`,
      estado: estadoPlazo(limite, hoy),
    })
  }

  for (const d of e.documentos) {
    for (const x of d.extracciones) {
      if (x.campo === 'tarea' || !esContradiccion(e, d, x)) continue
      const pagina = (localizarCita(d.paginas, x.cita)?.pagina ?? 0) + 1
      senales.push({
        tipo: 'contradiccion',
        texto: `${ETIQUETAS[x.campo]}: un documento contradice la ficha`,
        evidencia: `Ficha: ${mostrarValor(x.campo, e.ficha[x.campo])}. ${d.titulo}, pág. ${pagina}: ${mostrarValor(x.campo, x.valor)}`,
        puntos: 3,
        regla: 'Un documento contradice la ficha',
        enlace: `/expedientes/${e.id}/documentos/${d.id}?dato=${x.id}`,
      })
    }
  }

  const pendientes = e.requeridos.filter((r) => !r.recibido)
  if (pendientes.length > 0) {
    const solicitado = pendientes.every((r) => r.solicitadoEl) ? pendientes[0]?.solicitadoEl : null
    senales.push({
      tipo: 'documentacion',
      texto: `Falta: ${enumerar(pendientes.map((r) => r.nombre))}`,
      evidencia: solicitado ? `Solicitado el ${fechaCorta(solicitado)}, sin recibir` : 'Todavía no se ha solicitado al cliente',
      puntos: vencePronto ? 3 : 2,
      regla: vencePronto ? 'Falta documentación con un vencimiento cercano' : 'Falta documentación',
    })
  }

  for (const t of e.tareas) {
    const retraso = diasEntre(t.vence, hoy)
    if (t.hecha || retraso < 0) continue
    senales.push({
      tipo: 'tarea',
      texto: `${retraso ? 'Tarea atrasada' : 'Tarea para hoy'}: ${t.titulo}`,
      evidencia: retraso ? `Debía estar hecha el ${fechaCorta(t.vence)}` : 'Vence hoy',
      puntos: 2,
      regla: retraso ? 'Tarea atrasada' : 'Tarea para hoy',
      estado: estadoPlazo(t.vence, hoy),
    })
  }

  const ultima = e.actuaciones.map((a) => a.fecha).sort().at(-1)
  if (ultima && diasEntre(ultima, hoy) >= DIAS_INACTIVIDAD) {
    senales.push({
      tipo: 'inactividad',
      texto: `Sin actividad desde hace ${dias(diasEntre(ultima, hoy))}`,
      evidencia: `Última actuación: ${fechaCorta(ultima)}`,
      puntos: 2,
      regla: `Sin actividad durante ${DIAS_INACTIVIDAD} días o más`,
    })
  }

  return senales.sort((a, b) => b.puntos - a.puntos)
}

function recomendarSinAccion(e: Expediente, senales: Senal[]): string | null {
  const tiene = (tipo: TipoSenal) => senales.some((s) => s.tipo === tipo)
  if (tiene('tarea')) return 'Terminar la tarea pendiente'
  if (tiene('documentacion')) return `Recordar a ${e.cliente.contacto} la documentación pendiente`
  if (tiene('vencimiento')) return 'Preparar el vencimiento'
  if (tiene('inactividad')) return `Informar a ${e.cliente.contacto} y retomar el asunto`
  return null
}

/** La siguiente actuación sale de reglas ordenadas, no de la IA. */
export function siguienteActuacion(e: Expediente, senales: Senal[]): Accion | null {
  const sinSolicitar = e.requeridos.some((r) => !r.recibido && !r.solicitadoEl)
  if (sinSolicitar && e.borrador) {
    return { tipo: 'borrador', recomendacion: `Pedir a ${e.cliente.contacto} la documentación que falta`, texto: 'Solicitar documentación' }
  }
  const contradiccion = senales.find((s) => s.tipo === 'contradiccion')
  if (contradiccion?.enlace) {
    return { tipo: 'enlace', recomendacion: 'Decidir qué dato es el correcto', texto: 'Revisar contradicción', destino: contradiccion.enlace }
  }
  const recomendacion = recomendarSinAccion(e, senales)
  return recomendacion ? { tipo: 'enlace', recomendacion, texto: 'Abrir expediente', destino: `/expedientes/${e.id}` } : null
}

export interface EntradaRadar {
  expediente: Expediente
  senales: Senal[]
  prioridad: number
  accion: Accion | null
}

export function construirRadar(expedientes: Expediente[], hoy: string): EntradaRadar[] {
  return expedientes
    .filter((e) => e.estado === 'abierto')
    .map((expediente) => {
      const senales = calcularSenales(expediente, hoy)
      return {
        expediente,
        senales,
        prioridad: senales.reduce((total, s) => total + s.puntos, 0),
        accion: siguienteActuacion(expediente, senales),
      }
    })
    .sort((a, b) => b.prioridad - a.prioridad)
}
