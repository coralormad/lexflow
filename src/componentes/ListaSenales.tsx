import { Link } from 'react-router'
import type { Senal, TipoSenal } from '../dominio/radar'

const COLOR: Record<TipoSenal, string> = {
  vencimiento: 'text-alerta',
  contradiccion: 'text-alerta',
  documentacion: 'text-aviso',
  tarea: 'text-aviso',
  inactividad: 'text-aviso',
}

export function ListaSenales({ senales }: { senales: Senal[] }) {
  return (
    <ul className="space-y-3">
      {senales.map((s) => (
        <li key={s.tipo + s.texto}>
          <p className={`font-medium ${COLOR[s.tipo]}`}>{s.texto}</p>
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
