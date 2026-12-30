import { Link } from 'react-router'
import type { Senal } from '../dominio/radar'
import { COLOR_PLAZO } from './colorPlazo'

export function ListaSenales({ senales }: { senales: Senal[] }) {
  return (
    <ul className="space-y-3">
      {senales.map((s) => (
        <li key={s.tipo + s.texto + s.evidencia}>
          <p className={`font-medium ${COLOR_PLAZO[s.estado ?? 'proximo']}`}>{s.texto}</p>
          <p className="text-gris">
            {s.evidencia}
            {s.enlace && (
              <>
                {'. '}
                <Link to={s.enlace} className="enlace">Ver en el documento</Link>
              </>
            )}
          </p>
        </li>
      ))}
    </ul>
  )
}
