import { Link } from 'react-router'
import { AbrirArchivo } from '../componentes/AbrirArchivo'
import { Buscador, useBusqueda } from '../componentes/Buscador'
import { Cabecera } from '../componentes/Cabecera'
import { fechaCorta } from '../dominio/formato'
import { coincide } from '../dominio/gestion'
import { useEstado } from '../estado'

export function Documentos() {
  const { expedientes } = useEstado()
  const { q, cambiar } = useBusqueda()
  const todos = expedientes.flatMap((e) => e.documentos.map((d) => ({ d, e })))
  const lista = todos.filter(({ d, e }) => coincide(q, [d.titulo, d.tipo, e.referencia, e.titulo, e.cliente.nombre])).sort((a, b) => b.d.fecha.localeCompare(a.d.fecha))

  return (
    <>
      <Cabecera titulo="Documentos" previo={<p>{todos.length} {todos.length === 1 ? 'documento' : 'documentos'}</p>} />
      <div className="contenedor mt-10">
        <Buscador etiqueta="Buscar por título, tipo, cliente o expediente" valor={q} alCambiar={(v) => cambiar('q', v)} />
        <p role="status" className="mt-6 text-gris">
          {q.trim() ? (lista.length ? `${lista.length} de ${todos.length}` : `Ningún documento coincide con «${q.trim()}».`) : 'Para añadir uno, abre su expediente y pulsa Subir archivo.'}
        </p>
        <ul className="mt-2">
          {lista.map(({ d, e }) => (
            <li key={d.id} className="grid items-center gap-x-10 gap-y-2 border-t border-linea py-5 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_110px]">
              <div className="min-w-0">
                <h2 className="text-[22px] leading-tight wrap-anywhere">{d.paginas.length ? <Link to={`/expedientes/${e.id}/documentos/${d.id}`} className="underline-offset-4 hover:underline">{d.titulo}</Link> : d.titulo}</h2>
                <p className="mt-1 text-gris">{d.tipo}, {fechaCorta(d.fecha)}</p>
              </div>
              <p className="min-w-0 wrap-anywhere"><Link to={`/expedientes/${e.id}`} className="enlace">{e.referencia}</Link><span className="block text-gris">{e.cliente.nombre}</span></p>
              <div className="flex flex-wrap gap-2 md:justify-end">{d.ruta ? <AbrirArchivo documento={d} /> : <span className="text-gris">Ejemplo, sin archivo</span>}</div>
            </li>
          ))}
        </ul>
      </div>
    </>
  )
}
