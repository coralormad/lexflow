import { Link } from 'react-router'
import type { EntradaAgenda } from '../dominio/agenda'
import { useEstado } from '../estado'
import { Casilla } from './Casilla'
import { CumplirVencimiento } from './CumplirVencimiento'
import { EtiquetaPlazo } from './Etiqueta'
import { Icono } from './Icono'

/** Una tarea o un vencimiento, que se resuelve sin cambiar de pantalla. */
export function FilaAgenda({ entrada: x, compacta = false }: { entrada: EntradaAgenda; compacta?: boolean }) {
  const { alternarTarea } = useEstado()
  const { expediente: e } = x
  return (
    <li className={`flex gap-3.5 border-t border-trazo first:border-t-0 ${compacta ? 'py-3' : 'px-4 py-4 sm:px-5'}`}>
      {x.tipo === 'tarea' ? (
        <Casilla hecha={false} etiqueta={`Marcar como hecha: ${x.texto}`} alCambiar={() => alternarTarea(e.id, x.id)} />
      ) : <span className="grid size-6 shrink-0 place-items-center text-marino"><Icono nombre="reloj" /></span>}
      <div className="flex min-w-0 flex-1 flex-wrap items-start justify-between gap-x-5 gap-y-2">
        <div className={`min-w-0 wrap-anywhere ${compacta ? 'basis-full' : 'flex-1 basis-[240px]'}`}>
          <p className={`font-medium text-marino ${compacta ? 'line-clamp-2' : ''}`}>{x.texto}</p>
          <p className={`text-[14px] text-gris ${compacta ? 'line-clamp-1' : ''}`}><Link to={`/expedientes/${e.id}`} className="enlace">{e.titulo}</Link>{!compacta && <>, {e.referencia}, {e.cliente.nombre}</>}</p>
          {!compacta && <p className="text-[14px] text-gris">{e.responsable}</p>}
        </div>
        <EtiquetaPlazo fecha={x.fecha} />
        {!compacta && x.tipo === 'vencimiento' && <CumplirVencimiento expediente={e} />}
      </div>
    </li>
  )
}
