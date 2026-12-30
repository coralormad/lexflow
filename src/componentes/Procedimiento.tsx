import { Link } from 'react-router'
import { clasificarExpediente } from '../dominio/clasificacion'
import type { Expediente } from '../dominio/tipos'

/** En la ficha: el procedimiento que nombran los documentos leídos, con salto a la frase. */
export function Procedimiento({ expediente: e }: { expediente: Expediente }) {
  const lista = clasificarExpediente(e)
  if (lista.length === 0) return null
  return (
    <div>
      <dt className="text-[13px] text-gris">Procedimiento, según los documentos</dt>
      {lista.map((c) => (
        <dd key={c.procedimiento + c.numero} className="mb-1 wrap-anywhere">
          {c.procedimiento} {c.numero}
          <span className="block text-[14px] text-gris">{c.orden ? `Orden ${c.orden.toLowerCase()}` : 'El orden no consta con claridad'}{c.nig && `, NIG ${c.nig}`}</span>
          <Link className="enlace text-[14px]" to={`/expedientes/${e.id}/documentos/${c.documento.id}?cita=${encodeURIComponent(c.cita)}`}>{c.documento.titulo}, pág.&nbsp;{c.pagina}</Link>
        </dd>
      ))}
    </div>
  )
}
