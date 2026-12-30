import { Link } from 'react-router'
import type { Senal, TipoSenal } from '../dominio/radar'
import { COLOR_PLAZO } from './colorPlazo'
import { Icono, type NombreIcono } from './Icono'

const ICONOS: Record<TipoSenal, NombreIcono> = { vencimiento: 'reloj', contradiccion: 'duda', documentacion: 'clip', tarea: 'tarea', inactividad: 'pausa' }

/** `maximo` recorta en las listas; en el expediente salen todas. */
export function ListaSenales({ senales, maximo = Infinity }: { senales: Senal[]; maximo?: number }) {
  return (
    <ul className="space-y-3">
      {senales.slice(0, maximo).map((s, i) => {
        const color = COLOR_PLAZO[s.estado ?? 'proximo']
        return (
          <li key={s.tipo + s.texto + s.evidencia + i} className="flex gap-3">
            <Icono nombre={ICONOS[s.tipo]} className={`mt-0.5 ${color}`} />
            <div className="min-w-0 wrap-anywhere">
              <p className={`font-medium ${color}`}>{s.texto}</p>
              <p className="text-gris">
                <span className="mr-2">{s.evidencia}</span>
                {s.enlace && <Link to={s.enlace} className="enlace inline-block">Ver en el documento</Link>}
              </p>
            </div>
          </li>
        )
      })}
      {senales.length > maximo && <li className="pl-8 text-gris">Y {senales.length - maximo} avisos más en el expediente</li>}
    </ul>
  )
}
