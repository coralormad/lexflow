import { HOY } from '../datos/demo'
import { carta, type Texto } from './plantillas'
import { esInterna } from './situacion'
import type { Expediente } from './tipos'

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
const PEQUENOS = ['cero', 'un', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte']
const NUMERO = `(?:${PEQUENOS.slice(1).join('|')}|una|veinti\\p{L}+|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien|ciento|\\p{L}+cient[oa]s|quinient[oa]s|mil|millón|millones)`

const FECHA = `(?:(?<dia>${DIAS.join('|')}),?\\s+(?:día\\s+)?)?(?:(?<d>\\d{1,2})\\s+de\\s+(?<mes>${MESES.join('|')})(?:\\s+del?\\s+(?<a>\\d{4}))?|(?<iso>\\d{4}-\\d{2}-\\d{2})|(?<corta>\\d{1,2}[/-]\\d{1,2}(?:[/-]\\d{2,4})?)(?![/\\d]))`
const LEGAL = String.raw`(?:artículos?|arts?\.|ley(?:\s+orgánica)?|real\s+decreto(?:[-\s]ley)?|sentencia|STS|SAP|STC|STSJ)\s+(?:n\.?[ºo]\s*|número\s+)?\d+(?:[/.,]\d+)*(?:\s+(?:de\s+la|del)\s+\p{Lu}\p{L}*(?:\s+(?:de\s+)?\p{Lu}\p{L}*)*)?`
const PLAZO = `(?<cuanto>\\d+|${NUMERO}(?:\\s+(?:y\\s+)?${NUMERO})*)\\s+(?<unidad>día|semana|mes|año|hora)(?:e?s)?(?!\\p{L})(?:\\s+(?:hábiles|naturales))?`
const EN_LETRA = `${NUMERO}(?:\\s+(?:y\\s+)?${NUMERO})*\\s+(?:de\\s+)?euros`
const CIFRA = String.raw`\d+(?:[.,]\d+)*`

const TODO = new RegExp(String.raw`(?<lista>^[ \t]*\d+[.)][ \t])|(?<![\p{L}\d])(?:(?<legal>${LEGAL})|(?<fecha>${FECHA})|(?<plazo>${PLAZO})|(?<letra>${EN_LETRA})|(?<cifra>${CIFRA}))`, 'gimu')

const llano = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ')
const aNumero = (t: string) => parseFloat(/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t) ? t.replaceAll('.', '').replace(',', '.') : t.replace(',', '.'))

type Grupos = Record<string, string | undefined>
interface Fecha { d: number; m: number; a: number | null; dia: string | undefined }

function leerFecha(g: Grupos): Fecha {
  if (g.iso) {
    const [a, m, d] = g.iso.split('-').map(Number)
    return { d: d!, m: m!, a: a!, dia: g.dia }
  }
  if (g.corta) {
    const [d, m, a] = g.corta.split(/[/-]/).map(Number)
    return { d: d!, m: m!, a: a === undefined ? null : a < 100 ? 2000 + a : a, dia: g.dia }
  }
  return { d: Number(g.d), m: MESES.indexOf(g.mes!.toLowerCase()) + 1, a: g.a ? Number(g.a) : null, dia: g.dia }
}
function leerPlazo(g: Grupos) {
  const n = PEQUENOS.map(llano).indexOf(llano(g.cuanto!).replace(/^una$/, 'un'))
  return `${n < 0 ? llano(g.cuanto!) : n} ${llano(g.unidad!)}`
}

/** Se escriben con mayúscula sin ser nombres propios de nadie. */
const CORRIENTES = new Set(['usted', 'ustedes', 'pdf', 'iva', 'dni', 'nif', 'registro', 'propiedad', 'mercantil', 'juzgado', 'tribunal', 'hacienda', 'seguridad', 'social'])

/** Igual que en `iniciar_correo`: ni notas internas ni lo que el cliente contó en la web. */
const NO_SE_ENVIA = /^(Relato|Respuestas) del cliente/

/** Lo mismo que recibe la IA, más lo que ha escrito el abogado: todo lo demás se lo ha inventado. */
export const fuente = (e: Expediente, ...escrito: string[]) => [
  HOY, e.titulo, e.referencia, e.materia, e.fase, e.responsable, e.cliente.nombre, e.cliente.contacto, e.asuntoVencimiento, ...Object.values(e.ficha),
  ...e.requeridos.map((r) => r.nombre), ...e.actuaciones.filter((a) => !esInterna(a) && !NO_SE_ENVIA.test(a.texto)).flatMap((a) => [a.fecha, a.texto]), ...escrito,
].filter(Boolean).join('\n')

export interface Comprobado {
  texto: string
  /** Datos sustituidos por un hueco porque no constan. */
  quitados: string[]
  /** Nombres que no constan. No se quitan: puede ser una palabra corriente con mayúscula. */
  nombres: string[]
}

/** Quita fechas, plazos, cifras y citas legales que no estén en la fuente. Que consten no prueba que la frase sea correcta: la revisa una persona. */
export function comprobar(texto: string, origen: string): Comprobado {
  const fechas: Fecha[] = []
  const plazos = new Set<string>()
  const cifras = new Set<number>()
  for (const x of origen.matchAll(TODO)) {
    const g = x.groups!
    if (g.fecha) fechas.push(leerFecha(g))
    else if (g.plazo) plazos.add(leerPlazo(g))
    for (const n of (g.fecha ? String(leerFecha(g).a ?? '') : x[0]).match(new RegExp(CIFRA, 'g')) ?? []) cifras.add(aNumero(n))
  }
  const llana = llano(origen)
  const consta = (g: Grupos, literal: string) => {
    if (g.fecha) {
      const f = leerFecha(g)
      return fechas.some((o) => {
        if (o.d !== f.d || o.m !== f.m || (f.a && o.a && f.a !== o.a) || (f.a && !o.a && !cifras.has(f.a))) return false
        const a = f.a ?? o.a
        return !f.dia || !a || llano(DIAS[new Date(Date.UTC(a, f.m - 1, f.d)).getUTCDay()]!) === llano(f.dia)
      })
    }
    if (g.plazo) return plazos.has(leerPlazo(g))
    if (g.cifra) return cifras.has(aNumero(g.cifra))
    return llana.includes(llano(literal))
  }

  const quitados: string[] = []
  // Los huecos que ya vienen marcados se respetan tal cual.
  const limpio = texto.split(/(\[[^\]]*\])/).map((trozo, i) => i % 2 ? trozo : trozo.replace(TODO, (...x) => {
    const literal = x[0] as string, g = x.at(-1) as Grupos
    if (g.lista || consta(g, literal)) return literal
    quitados.push(literal)
    return `[COMPLETAR: ${g.legal ? 'referencia legal' : g.fecha ? 'fecha' : g.plazo ? 'plazo' : g.letra ? 'importe' : 'dato'}]`
  })).join('')

  const palabras = new Set(llana.match(/[\p{L}'-]+/gu))
  const nombres = [...limpio.replace(/\[[^\]]*\]/g, ' ').matchAll(/(?<antes>^|.)[^\S\n]*(?<nombre>(?<![\p{L}])\p{Lu}[\p{L}'-]{2,}(?:\s+\p{Lu}[\p{L}'-]{2,})*)/gmu)].flatMap((x) => {
    // La primera palabra de una frase siempre lleva mayúscula.
    const partes = x.groups!.nombre!.split(/\s+/).slice(/^[.!?:¿¡«\n-]?$/.test(x.groups!.antes!) ? 1 : 0)
    const ajenas = partes.filter((p) => !palabras.has(llano(p)) && !CORRIENTES.has(llano(p)))
    return ajenas.length ? [ajenas.join(' ')] : []
  })
  return { texto: limpio, quitados: [...new Set(quitados)], nombres: [...new Set(nombres)] }
}

/** El saludo y la firma los pone el código, no la IA. */
export function componerCorreo(e: Expediente, propuesta: Texto, ...escrito: string[]) {
  const cuerpo = propuesta.cuerpo.trim().replace(/^(hola|estimad[oa]|buen[oa]s)[^\n]*\n+/i, '').replace(/\n+(un (cordial )?saludo|atentamente|saludos)[^\n]*(\n[^\n]*){0,2}$/i, '')
  const origen = fuente(e, ...escrito)
  const a = comprobar(propuesta.asunto, origen), c = comprobar(cuerpo, origen)
  return {
    correo: { asunto: a.texto, cuerpo: carta(e, [c.texto]) },
    quitados: [...new Set([...a.quitados, ...c.quitados])],
    nombres: [...new Set([...a.nombres, ...c.nombres])],
  }
}
