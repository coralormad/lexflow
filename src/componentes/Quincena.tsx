import { Link } from 'react-router'
import { fechaLarga } from '../dominio/formato'
import type { Dia } from '../dominio/panel'
import { TONO_PLAZO } from './Etiqueta'

const LETRAS = ['L', 'M', 'X', 'J', 'V', 'S', 'D']

/** Esta semana y la siguiente. Cada día con algo lleva a la Agenda de ese día; al pulsar el elegido se quita. */
export function Quincena({ dias, elegido, enlace }: { dias: Dia[]; elegido?: string; enlace: (fecha: string | null) => string }) {
  return (
    <div>
      <div aria-hidden="true" className="grid grid-cols-7 text-center text-[12px] opacity-75">{LETRAS.map((l) => <span key={l}>{l}</span>)}</div>
      <ul className="mt-1 grid grid-cols-7 gap-1">
        {dias.map((d) => {
          const n = d.estados.length
          const numero = Number(d.fecha.slice(8))
          const activo = elegido === d.fecha
          const contenido = (
            <>
              <span aria-hidden="true">{numero}</span>
              <span aria-hidden="true" className="puntos">{d.estados.slice(0, 3).map((e, i) => <i key={i} data-tono={TONO_PLAZO[e]} />)}</span>
            </>
          )
          return (
            <li key={d.fecha}>
              {n > 0 || activo ? (
                <Link to={enlace(activo ? null : d.fecha)} className="dia" data-hoy={d.hoy} data-pasado={d.pasado} aria-current={activo ? 'true' : undefined}
                  aria-label={`${fechaLarga(d.fecha)}${d.hoy ? ', hoy' : ''}: ${n} ${n === 1 ? 'asunto' : 'asuntos'}${activo ? '. Quitar el filtro' : ''}`}>{contenido}</Link>
              ) : (
                <span className="dia" data-hoy={d.hoy} data-pasado={d.pasado} data-finde={d.finDeSemana}><span className="sr-only">{fechaLarga(d.fecha)}{d.hoy && ', hoy'}, sin asuntos</span>{contenido}</span>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
