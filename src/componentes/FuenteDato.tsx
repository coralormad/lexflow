import { Link } from 'react-router'
import { mostrarValor } from '../dominio/formato'
import { fuenteDe } from '../dominio/fuentes'
import type { CampoFicha, Expediente } from '../dominio/tipos'

const ESTADOS = {
  con_fuente: { nombre: 'Con fuente', color: 'text-ok' },
  por_revisar: { nombre: 'Por revisar', color: 'text-aviso' },
  en_duda: { nombre: 'En duda', color: 'text-aviso' },
}

/** Debajo de cada dato de la ficha: quién lo dice, con salto a la frase. */
export function FuenteDato({ expediente: e, campo }: { expediente: Expediente; campo: CampoFicha }) {
  const fuente = fuenteDe(e, campo)
  if (!fuente) return null
  if (fuente.estado === 'sin_fuente') return <p className="mt-0.5 text-[14px] text-gris">Sin fuente: ninguna cita lo respalda</p>
  const { nombre, color } = ESTADOS[fuente.estado]
  const { documento: d, extraccion: x, pagina } = fuente.cita
  const otro = fuente.estado === 'en_duda' ? 'dice' : e.ficha[campo] === null ? 'propone' : null
  return (
    <p className="mt-0.5 text-[14px] wrap-anywhere">
      <span className={`font-medium ${color}`}>{nombre}:</span>{' '}
      <Link className="enlace" to={`/expedientes/${e.id}/documentos/${d.id}?dato=${x.id}`}>{d.titulo}, pág.&nbsp;{pagina}</Link>
      {otro && <>, {otro} <span className="font-medium text-marino">{mostrarValor(campo, x.valor)}</span></>}
    </p>
  )
}
