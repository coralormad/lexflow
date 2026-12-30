import type { Economia, GastoNuevo, HoraNueva } from '../dominio/economia'
import { supabase } from './servidor'

export type MotivoEconomia = 'sin_instalar' | 'conflicto' | 'permiso' | 'otro'
export class FalloEconomia extends Error {
  constructor(readonly motivo: MotivoEconomia, detalle: string) {
    super(detalle)
  }
}
/** PGRST202: la base de datos todavía no tiene esta función. */
const MOTIVOS: Record<string, MotivoEconomia> = { PGRST202: 'sin_instalar', LX409: 'conflicto', LX404: 'conflicto', '42501': 'permiso' }

function comprobar(error: { code: string; message: string } | null) {
  if (error) throw new FalloEconomia(MOTIVOS[error.code] ?? 'otro', error.message)
}

async function llamar<T>(funcion: string, valores?: object): Promise<T> {
  const { data, error } = await supabase.rpc(funcion, valores)
  comprobar(error)
  return data as T
}

export const cargarEconomia = () => llamar<Economia>('cargar_economia')
export const emitirMinuta = (expediente: string, iva: number, irpf: number, visto: number) => llamar<string>('emitir_minuta', { expediente, iva, irpf, visto })
export const cambiarMinuta = (minuta: string, nuevo: 'emitida' | 'cobrada' | 'anulada') => llamar<void>('cambiar_minuta', { minuta, nuevo })
export const autoria = (expediente: string) => llamar<Record<string, string>>('autoria', { expediente })
export const anotarHora = async (expediente: string, h: HoraNueva) => comprobar((await supabase.from('horas').insert({ ...h, expediente_id: expediente })).error)
export const anotarGasto = async (expediente: string, g: GastoNuevo) => comprobar((await supabase.from('gastos').insert({ ...g, expediente_id: expediente })).error)

/** Sin error pero sin filas: otra persona la ha incluido en una minuta o la ha borrado. */
export async function borrarApunte(tabla: 'horas' | 'gastos', id: string) {
  const { data, error } = await supabase.from(tabla).delete().eq('id', id).select('id')
  comprobar(error)
  if (!data?.length) throw new FalloEconomia('conflicto', 'Ya no se puede borrar')
}
