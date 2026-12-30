import type { ReactNode } from 'react'
import { HOY } from '../datos/demo'
import { estadoPlazo, textoPlazo, type EstadoPlazo } from '../dominio/plazos'

export type Tono = 'rojo' | 'ambar' | 'verde' | 'neutro'

export const TONO_PLAZO: Record<EstadoPlazo, Tono> = { vencido: 'rojo', hoy: 'rojo', proximo: 'ambar', en_plazo: 'neutro', completado: 'verde' }

export const Etiqueta = ({ tono = 'neutro', children }: { tono?: Tono; children: ReactNode }) => <span className="etiqueta" data-tono={tono}>{children}</span>

export const EtiquetaPlazo = ({ fecha }: { fecha: string }) => <Etiqueta tono={TONO_PLAZO[estadoPlazo(fecha, HOY)]}>{textoPlazo(fecha, HOY)}</Etiqueta>
