import { construirAgenda } from './agenda'
import { diaSiguiente } from './calendario'
import type { Expediente } from './tipos'

/** Petición a la API de Google Calendar. Sin respuesta (borrados) devuelve nulo. */
export type Pedir = (metodo: 'GET' | 'POST' | 'PUT' | 'DELETE', ruta: string, cuerpo?: object) => Promise<unknown>

export class FalloGoogle extends Error {
  constructor(readonly estado: number) {
    super(`Google ha respondido ${estado}`)
  }
}

export interface Evento {
  id: string
  status: string
  summary: string
  description: string
  start: { date: string }
  end: { date: string }
  transparency: string
  extendedProperties: { private: { lexflow: string } }
}
type Guardado = { id: string } & Partial<Omit<Evento, 'start' | 'end' | 'extendedProperties'>> & {
  start?: { date?: string }
  end?: { date?: string }
  extendedProperties?: { private?: Record<string, string> }
}

/** Google solo admite cifras y letras de la «a» a la «v». Siempre el mismo para la misma tarea: así no se duplica. */
const idEvento = (clave: string) => `t${[...new TextEncoder().encode(clave)].map((b) => b.toString(16).padStart(2, '0')).join('')}`

/** Las tareas sin hacer de los expedientes abiertos, sin el nombre del cliente ni el título del expediente. */
export const eventosDeTareas = (expedientes: Expediente[]): Evento[] =>
  construirAgenda(expedientes)
    .filter((x) => x.tipo === 'tarea')
    .map((x) => ({
      id: idEvento(`${x.expediente.id}/${x.id}`),
      status: 'confirmed',
      summary: `Tarea: ${x.texto} (${x.expediente.referencia})`,
      description: `Expediente ${x.expediente.referencia}. Responsable: ${x.expediente.responsable}. Creado por LexFlow: los cambios se hacen allí.`,
      start: { date: x.fecha },
      end: { date: diaSiguiente(x.fecha) },
      transparency: 'transparent',
      extendedProperties: { private: { lexflow: 'tarea' } },
    }))

const igual = (a: Guardado, b: Evento) =>
  a.status === b.status && a.summary === b.summary && a.description === b.description && a.start?.date === b.start.date && a.end?.date === b.end.date

/** Devuelve el calendario guardado si sigue existiendo; si no, crea otro. */
export async function prepararCalendario(pedir: Pedir, guardado: string | null) {
  if (guardado) {
    try {
      await pedir('GET', `/calendars/${encodeURIComponent(guardado)}`)
      return guardado
    } catch (e) {
      // Borrado en Google o de otra cuenta. Con cualquier otro fallo no se crea uno nuevo: quedarían dos.
      if (!(e instanceof FalloGoogle) || ![403, 404, 410].includes(e.estado)) throw e
    }
  }
  const nuevo = (await pedir('POST', '/calendars', { summary: 'LexFlow: tareas', timeZone: 'Europe/Madrid' })) as { id: string }
  return nuevo.id
}

/** Deja en el calendario exactamente estas tareas. Solo toca lo que creó LexFlow y se puede repetir sin duplicar. */
export async function sincronizar(pedir: Pedir, calendario: string, eventos: Evento[]) {
  const base = `/calendars/${encodeURIComponent(calendario)}/events`
  const hay = new Map<string, Guardado>()
  let pagina = ''
  do {
    // Con los borrados: Google no deja crear otro evento con el mismo identificador, hay que recuperarlo.
    const r = (await pedir('GET', `${base}?showDeleted=true&maxResults=2500${pagina && `&pageToken=${encodeURIComponent(pagina)}`}`)) as { items?: Guardado[]; nextPageToken?: string }
    for (const e of r.items ?? []) hay.set(e.id, e)
    pagina = r.nextPageToken ?? ''
  } while (pagina)

  const hecho = { nuevas: 0, cambiadas: 0, quitadas: 0 }
  for (const evento of eventos) {
    const actual = hay.get(evento.id)
    if (actual && igual(actual, evento)) continue
    if (actual) await pedir('PUT', `${base}/${evento.id}`, evento)
    else {
      try {
        await pedir('POST', base, evento)
      } catch (e) {
        if (!(e instanceof FalloGoogle) || e.estado !== 409) throw e
        await pedir('PUT', `${base}/${evento.id}`, evento)
      }
    }
    if (actual && actual.status !== 'cancelled') hecho.cambiadas++
    else hecho.nuevas++
  }
  const vigentes = new Set(eventos.map((e) => e.id))
  for (const e of hay.values()) {
    if (vigentes.has(e.id) || e.status === 'cancelled' || e.extendedProperties?.private?.lexflow !== 'tarea') continue
    try {
      await pedir('DELETE', `${base}/${encodeURIComponent(e.id)}`)
    } catch (x) {
      if (!(x instanceof FalloGoogle) || ![404, 410].includes(x.estado)) throw x
    }
    hecho.quitadas++
  }
  return hecho
}
