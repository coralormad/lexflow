import type { EstadoPlazo } from '../dominio/plazos'

/** Un solo criterio de color en todas las pantallas. El texto dice siempre lo mismo que el color. */
export const COLOR_PLAZO: Record<EstadoPlazo, string> = {
  vencido: 'text-alerta',
  hoy: 'text-alerta',
  proximo: 'text-aviso',
  en_plazo: 'text-gris',
  completado: 'text-ok',
}
