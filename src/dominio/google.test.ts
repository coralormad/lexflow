import { describe, expect, it } from 'vitest'
import { CLIENTES, EXPEDIENTES } from '../datos/demo'
import { eventosDeTareas, FalloGoogle, prepararCalendario, sincronizar, type Evento, type Pedir } from './google'

/** Imita lo que hace Google: conserva los borrados y no deja repetir su identificador. */
function imitar(porPagina = 2500) {
  const eventos = new Map<string, Evento>()
  const llamadas: string[] = []
  const pedir: Pedir = async (metodo, ruta, cuerpo) => {
    llamadas.push(metodo)
    const id = /\/events\/(\w+)$/.exec(ruta)?.[1]
    if (metodo === 'GET') {
      const desde = Number(/pageToken=(\d+)/.exec(ruta)?.[1] ?? 0)
      const todos = [...eventos.values()]
      return { items: todos.slice(desde, desde + porPagina), nextPageToken: desde + porPagina < todos.length ? String(desde + porPagina) : undefined }
    }
    if (metodo === 'POST') {
      const e = cuerpo as Evento
      if (eventos.has(e.id)) throw new FalloGoogle(409)
      eventos.set(e.id, e)
    }
    if (metodo === 'PUT') eventos.set(id!, cuerpo as Evento)
    if (metodo === 'DELETE') eventos.set(id!, { ...eventos.get(id!)!, status: 'cancelled' })
    return null
  }
  const vivos = () => [...eventos.values()].filter((e) => e.status !== 'cancelled')
  return { eventos, llamadas, pedir, vivos }
}
const tareas = eventosDeTareas(EXPEDIENTES)

describe('Tareas en Google Calendar', () => {
  it('lleva solo las tareas sin hacer, con identificadores válidos y sin el cliente', () => {
    const pendientes = EXPEDIENTES.filter((e) => e.estado === 'abierto').flatMap((e) => e.tareas.filter((t) => !t.hecha))
    expect(tareas).toHaveLength(pendientes.length)
    for (const t of tareas) expect(t.id).toMatch(/^[a-v0-9]{5,1024}$/)
    for (const c of CLIENTES) expect(JSON.stringify(tareas)).not.toContain(c.nombre)
  })
  it('repetir no duplica ni escribe nada', async () => {
    const g = imitar(1)
    expect(await sincronizar(g.pedir, 'c', tareas)).toEqual({ nuevas: tareas.length, cambiadas: 0, quitadas: 0 })
    g.llamadas.length = 0
    expect(await sincronizar(g.pedir, 'c', tareas)).toEqual({ nuevas: 0, cambiadas: 0, quitadas: 0 })
    expect(new Set(g.llamadas)).toEqual(new Set(['GET']))
  })
  it('quita la hecha, la recupera si se deshace y actualiza la que cambia', async () => {
    const g = imitar()
    await sincronizar(g.pedir, 'c', tareas)
    expect(await sincronizar(g.pedir, 'c', tareas.slice(1))).toMatchObject({ quitadas: 1 })
    expect(g.vivos()).toHaveLength(tareas.length - 1)
    expect(await sincronizar(g.pedir, 'c', tareas)).toMatchObject({ nuevas: 1 })
    const otra = tareas.map((t, i) => (i ? t : { ...t, start: { date: '2027-03-01' }, end: { date: '2027-03-02' } }))
    expect(await sincronizar(g.pedir, 'c', otra)).toEqual({ nuevas: 0, cambiadas: 1, quitadas: 0 })
    expect(g.eventos.get(tareas[0]!.id)!.start.date).toBe('2027-03-01')
  })
  it('recupera un borrado que Google ya no enseña en la lista', async () => {
    const g = imitar()
    await sincronizar(g.pedir, 'c', tareas)
    const sinLista: Pedir = async (m, r, c) => (m === 'GET' ? {} : g.pedir(m, r, c))
    await sincronizar(sinLista, 'c', tareas)
    expect(g.vivos()).toHaveLength(tareas.length)
  })
  it('no toca los eventos que haya añadido la persona', async () => {
    const g = imitar()
    g.eventos.set('mio', { id: 'mio', status: 'confirmed', summary: 'Dentista' } as Evento)
    await sincronizar(g.pedir, 'c', [])
    expect(g.vivos()).toHaveLength(1)
  })
  it('crea otro calendario solo si el anterior ya no existe', async () => {
    const con = (estado: number): Pedir => async (m) => {
      if (m === 'GET' && estado) throw new FalloGoogle(estado)
      return { id: 'nuevo' }
    }
    expect(await prepararCalendario(con(0), 'viejo')).toBe('viejo')
    expect(await prepararCalendario(con(404), 'viejo')).toBe('nuevo')
    expect(await prepararCalendario(con(0), null)).toBe('nuevo')
    await expect(prepararCalendario(con(500), 'viejo')).rejects.toThrow()
  })
})
