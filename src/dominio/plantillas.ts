import { clasificarExpediente } from './clasificacion'
import { fechaEscrita, mostrarValor } from './formato'
import { situacion } from './situacion'
import type { Expediente } from './tipos'

export interface Texto { asunto: string; cuerpo: string }

export interface Plantilla {
  id: string
  nombre: string
  /** Un correo al cliente se puede abrir en el programa de correo; un escrito, no. */
  clase: 'correo' | 'escrito'
  componer: (e: Expediente, hoy: string) => Texto
}

const hueco = (que: string) => `[COMPLETAR: ${que}]`
const oHueco = (valor: string | null, que: string) => valor || hueco(que)

/** Lo que el abogado todavía tiene que rellenar. */
export const huecos = (texto: string) => texto.match(/\[COMPLETAR: [^\]]*\]/g) ?? []

const lista = (nombres: string[]) => nombres.map((n) => `- ${n}`).join('\n')
export const carta = (e: Expediente, parrafos: string[]) => `Hola, ${e.cliente.contacto}:\n\n${parrafos.filter(Boolean).join('\n\n')}\n\nUn saludo,\n${e.responsable}`

/** Solo si los documentos nombran uno: entre varios, elige el abogado. */
function autos(e: Expediente) {
  const [c, otro] = clasificarExpediente(e)
  if (!c || otro) return `Procedimiento ${hueco('número de autos')}`
  return `${c.procedimiento.startsWith('Procedimiento') ? '' : 'Procedimiento: '}${c.procedimiento} ${c.numero}`
}
const cliente = (e: Expediente) => `${e.cliente.nombre}${e.cliente.nif ? `, con NIF ${e.cliente.nif}` : ''}`

export const PLANTILLAS: Plantilla[] = [
  {
    id: 'estado', nombre: 'Informar de cómo va el asunto', clase: 'correo',
    componer: (e) => {
      const { faltan } = situacion(e)
      return {
        asunto: `Situación de su expediente ${e.referencia}`,
        cuerpo: carta(e, [
          `Le escribo para contarle cómo va su asunto (${e.titulo}).`,
          `Está en la fase de ${e.fase.toLowerCase()}. ${hueco('última novedad y qué significa para el cliente')}`,
          faltan.length ? `Para seguir avanzando todavía necesitamos:\n${lista(faltan.map((r) => r.nombre))}` : 'Por ahora no necesitamos ningún documento suyo.',
          'Si tiene cualquier duda, llámenos.',
        ]),
      }
    },
  },
  {
    id: 'recordatorio', nombre: 'Recordar los documentos que faltan', clase: 'correo',
    componer: (e) => {
      const { faltan } = situacion(e)
      return {
        asunto: `Documentación pendiente de su expediente ${e.referencia}`,
        cuerpo: carta(e, [
          'Le recordamos que todavía no hemos recibido:',
          faltan.length ? lista(faltan.map((r) => r.nombre)) : hueco('documentos que faltan'),
          `Necesitaríamos tenerlo antes del ${hueco('fecha')}. Si no puede conseguirlo, díganoslo y buscaremos otra forma.`,
        ]),
      }
    },
  },
  {
    id: 'reunion', nombre: 'Proponer una reunión', clase: 'correo',
    componer: (e) => ({
      asunto: `Reunión sobre su expediente ${e.referencia}`,
      cuerpo: carta(e, [
        `Nos gustaría reunirnos con usted para hablar de su asunto (${e.titulo}).`,
        `Le proponemos el ${hueco('día y hora')}, en ${hueco('lugar o videollamada')}.`,
        '¿Le viene bien? Si no, díganos qué días prefiere.',
      ]),
    }),
  },
  {
    id: 'reclamacion', nombre: 'Reclamar un pago a la parte contraria', clase: 'escrito',
    componer: (e, hoy) => ({
      asunto: 'Reclamación de pago',
      cuerpo: [
        `${hueco('ciudad')}, ${fechaEscrita(hoy)}`,
        `A la atención de ${oHueco(e.ficha.contrario, 'parte contraria')}`,
        `Nos dirigimos a ustedes en nombre de nuestro cliente, ${cliente(e)}.`,
        `Según la documentación de que disponemos, ustedes deben a nuestro cliente ${e.ficha.cuantia ? mostrarValor('cuantia', e.ficha.cuantia) : hueco('importe')} por ${hueco('origen de la deuda')}.`,
        `Les pedimos que lo abonen antes del ${hueco('fecha')} en la cuenta ${hueco('cuenta del cliente')}. Si prefieren proponer otra solución, pueden responder a esta carta.`,
        'Si no recibimos respuesta, nuestro cliente podrá acudir a los tribunales.',
        `Atentamente,\n${e.responsable}`,
      ].join('\n\n'),
    }),
  },
  {
    id: 'aportacion', nombre: 'Aportar documentos al juzgado', clase: 'escrito',
    componer: (e, hoy) => {
      const recibidos = e.requeridos.filter((r) => r.recibido).map((r) => r.nombre)
      return {
        asunto: 'Escrito de aportación de documentos',
        cuerpo: [
          `AL ${oHueco(e.ficha.organo, 'órgano judicial').replace(/^[^[].*/, (t) => t.toLocaleUpperCase('es'))}`,
          autos(e),
          `${oHueco(e.ficha.procurador, 'quien representa al cliente')}, en nombre de ${cliente(e)}, según consta en las actuaciones, comparezco y DIGO:`,
          `Que mediante este escrito aporto los documentos siguientes:\n${recibidos.length ? lista(recibidos) : hueco('documentos que se aportan')}`,
          `Se aportan para acreditar ${hueco('qué demuestran')}.`,
          'Por lo expuesto, SOLICITO que se tenga por presentado este escrito con sus documentos, se admita y se unan a las actuaciones.',
          `En ${hueco('ciudad')}, a ${fechaEscrita(hoy)}.`,
          hueco('firmas'),
        ].join('\n\n'),
      }
    },
  },
]

/** Lo guarda como texto. La marca inicial hace que el navegador lea bien las tildes. */
export const archivoDeTexto = (t: Texto) =>
  new File([`\uFEFF${t.asunto}\n\n${t.cuerpo}`.replaceAll('\n', '\r\n')], 'borrador.txt', { type: 'text/plain' })
