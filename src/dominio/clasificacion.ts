import { plegar } from './gestion'
import type { Documento, Expediente } from './tipos'

/** De qué procedimiento habla un documento leído, con la frase que lo dice. Son reglas, sin IA: si no consta, no se deduce. */
export interface Clasificacion { procedimiento: string; numero: string; orden: string | null; nig: string | null; cita: string; documento: Documento; pagina: number }

const CLASES = [
  'procedimiento ordinario', 'juicio ordinario', 'juicio verbal', 'procedimiento verbal', 'procedimiento monitorio', 'juicio monitorio', 'juicio cambiario',
  'ejecución de títulos judiciales', 'ejecución de títulos no judiciales', 'procedimiento abreviado', 'diligencias previas', 'juicio sobre delitos leves', 'juicio rápido',
  'despido', 'procedimiento laboral', 'recurso contencioso-administrativo', 'divorcio contencioso', 'divorcio de mutuo acuerdo', 'concurso de acreedores', 'recurso de apelación', 'recurso de casación', 'recurso de suplicación',
]
/** «Ordinario» y «abreviado» existen en varios órdenes: el orden lo dice el órgano o no lo dice nadie. */
const ORDENES: [string, RegExp][] = [
  ['Contencioso-administrativo', /(juzgado|seccion|sala)[^.]{0,30}contencioso/],
  ['Social', /(juzgado|seccion|sala)[^.]{0,20}(social|laboral)/],
  ['Penal', /(juzgado|seccion|sala)[^.]{0,20}(penal|instruccion|violencia sobre)/],
  ['Mercantil', /(juzgado|seccion)[^.]{0,20}mercantil/],
  ['Civil', /(juzgado|seccion|sala)[^.]{0,20}(civil|primera instancia|familia)/],
]
const NUMERO = /^\s*(?:n(?:úm(?:ero)?)?\.?\s*(?:º|o)?\.?\s*)?(\d{1,6}\/\d{4})/i

export function clasificar(d: Documento): Clasificacion | null {
  const parrafos = d.paginas.flat()
  const texto = parrafos.join('\n')
  for (const [pagina, lista] of d.paginas.entries()) {
    for (const parrafo of lista) {
      const minusculas = parrafo.toLowerCase()
      for (const clase of CLASES) {
        const i = minusculas.indexOf(clase)
        // El número va justo detrás: así no se toma el de otro asunto citado de paso.
        const n = i < 0 ? null : NUMERO.exec(parrafo.slice(i + clase.length))
        if (!n) continue
        const encabezado = parrafos.map(plegar)
        const ordenes = ORDENES.filter(([, r]) => encabezado.some((p) => r.test(p))).map(([o]) => o)
        return {
          procedimiento: clase[0]!.toUpperCase() + clase.slice(1), numero: n[1]!,
          // Dos órdenes en el mismo texto: no se elige por el abogado.
          orden: ordenes.length === 1 ? ordenes[0]! : null,
          nig: /\bN\.?I\.?G\.?\s*:?\s*([\d.\-/]{12,30}\d)/i.exec(texto)?.[1] ?? null,
          cita: parrafo.slice(i, i + clase.length + n[0].length), documento: d, pagina: pagina + 1,
        }
      }
    }
  }
  return null
}

/** Una por procedimiento, empezando por lo que dice el documento más reciente. */
export function clasificarExpediente(e: Expediente): Clasificacion[] {
  const vistas = new Set<string>()
  return [...e.documentos].sort((a, b) => b.fecha.localeCompare(a.fecha)).flatMap((d) => clasificar(d) ?? []).filter((c) => {
    const clave = `${c.procedimiento} ${c.numero}`
    return vistas.has(clave) ? false : Boolean(vistas.add(clave))
  })
}

const TIPOS: [string, RegExp][] = [
  ['Notificación judicial', /\b(diligencia|providencia|decreto|auto|sentencia|requerimiento|cedula|notificacion|citacion|emplazamiento)\b/],
  ['Factura', /\b(factura|facturas|recibo|minuta)\b/],
  ['Contrato', /\b(contrato|arrendamiento|escritura|convenio|anexo)\b/],
  ['Identificación', /\b(dni|nie|pasaporte|cif|nif)\b/],
  ['Informe', /\b(informe|dictamen|pericial|inventario|nota simple|certificado)\b/],
  ['Comunicación', /\b(carta|correo|email|burofax|comunicacion)\b/],
  ['Escrito', /\b(demanda|contestacion|escrito|recurso|querella|denuncia|alegaciones|solicitud)\b/],
]
/** Solo es la opción que sale marcada al subir; la persona la cambia si no acierta. */
export function sugerirTipo(titulo: string) {
  const t = plegar(titulo).replace(/[-.]/g, ' ')
  return TIPOS.find(([, r]) => r.test(t))?.[0] ?? 'Otro'
}

/** El mismo tamaño exacto y formato: casi seguro, el mismo archivo. */
export const posibleDuplicado = (e: Expediente, a: { size: number; mime: string }) => e.documentos.find((d) => d.tamano === a.size && d.mime === a.mime) ?? null
