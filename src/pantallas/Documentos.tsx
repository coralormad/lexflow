import { Link } from 'react-router'
import { AbrirArchivo } from '../componentes/AbrirArchivo'
import { Buscador, useBusqueda, useTramo } from '../componentes/Buscador'
import { Cabecera } from '../componentes/Cabecera'
import { Etiqueta } from '../componentes/Etiqueta'
import { Icono } from '../componentes/Icono'
import { useCrear } from '../componentes/Nuevo'
import { Segmentos } from '../componentes/Segmentos'
import { fechaCorta } from '../dominio/formato'
import { coincide } from '../dominio/gestion'
import type { Documento } from '../dominio/tipos'
import { useEstado } from '../estado'

const porRevisar = (d: Documento) => d.extracciones.filter((x) => x.estado === 'pendiente').length
const FILTROS: { valor: string; nombre: string; pasa: (d: Documento) => boolean }[] = [
  { valor: '', nombre: 'Todos', pasa: () => true },
  { valor: 'revisar', nombre: 'Por revisar', pasa: (d) => porRevisar(d) > 0 },
  { valor: 'archivo', nombre: 'Con archivo', pasa: (d) => d.ruta !== null },
]

export function Documentos() {
  const { expedientes } = useEstado()
  const { q, parametros, cambiar } = useBusqueda()
  const crear = useCrear()
  const ver = FILTROS.find((f) => f.valor === parametros.get('ver')) ?? FILTROS[0]!
  const todos = expedientes.flatMap((e) => e.documentos.map((d) => ({ d, e })))
  const hallados = todos.filter(({ d, e }) => coincide(q, [d.titulo, d.tipo, e.referencia, e.titulo, e.cliente.nombre]))
  const tipos = [...new Set(todos.map(({ d }) => d.tipo))].sort((a, b) => a.localeCompare(b, 'es'))
  const tipo = tipos.find((t) => t === parametros.get('tipo')) ?? ''
  const deTipo = hallados.filter(({ d }) => !tipo || d.tipo === tipo)
  const lista = deTipo.filter(({ d }) => ver.pasa(d)).sort((a, b) => b.d.fecha.localeCompare(a.d.fecha))
  const { visibles, mas } = useTramo(lista, `${q}|${ver.valor}|${tipo}`)

  return (
    <>
      <Cabecera titulo="Documentos" acciones={<button type="button" className="boton boton-lleno" onClick={() => crear('archivo')}><Icono nombre="subir" />Subir archivo</button>} />
      <div className="contenedor mt-5">
        <div className="flex flex-wrap items-center gap-3">
          <Buscador etiqueta="Título, tipo, cliente o expediente" valor={q} alCambiar={(v) => cambiar('q', v)} />
          <Segmentos etiqueta="Ver" valor={ver.valor} alCambiar={(v) => cambiar('ver', v)} opciones={FILTROS.map((f) => ({ valor: f.valor, nombre: f.nombre, cuenta: deTipo.filter(({ d }) => f.pasa(d)).length }))} />
          <select className="campo w-full sm:w-auto" aria-label="Tipo de documento" value={tipo} onChange={(ev) => cambiar('tipo', ev.target.value)}>
            <option value="">Todos los tipos</option>
            {tipos.map((t) => <option key={t}>{t}</option>)}
          </select>
        </div>
        <p role="status" className={q.trim() || lista.length === 0 ? 'mt-4 text-gris' : ''}>
          {q.trim() ? (lista.length ? `${lista.length} ${lista.length === 1 ? 'coincidencia' : 'coincidencias'}` : `Ningún documento coincide con «${q.trim()}».`) : lista.length === 0 && (todos.length ? 'No hay documentos con este filtro.' : 'Todavía no hay documentos. Pulsa Subir archivo y elige su expediente.')}
        </p>
        {lista.length > 0 && (
          <ul className="tarjeta mt-4">
            {visibles.map(({ d, e }) => {
              const pendientes = porRevisar(d)
              return (
                <li key={e.id + d.id} className="grid grid-cols-[36px_minmax(0,1fr)] items-center gap-x-4 gap-y-2 border-t border-trazo px-5 py-4 first:border-t-0 md:grid-cols-[36px_minmax(0,1.3fr)_minmax(0,1fr)_170px]">
                  <span className="grid size-9 place-items-center rounded-lg bg-crema text-marino"><Icono nombre="documento" /></span>
                  <div className="min-w-0">
                    <h2 className="text-[19px] leading-tight wrap-anywhere">{d.paginas.length ? <Link to={`/expedientes/${e.id}/documentos/${d.id}`} className="enlace">{d.titulo}</Link> : d.titulo}</h2>
                    <p className="mt-0.5 text-[14px] text-gris">{d.tipo}, {fechaCorta(d.fecha)}</p>
                  </div>
                  <p className="col-start-2 min-w-0 wrap-anywhere md:col-start-auto"><Link to={`/expedientes/${e.id}#documentos`} className="enlace">{e.titulo}</Link><span className="block text-[14px] text-gris">{e.referencia}, {e.cliente.nombre}</span></p>
                  <div className="col-start-2 flex flex-wrap items-center gap-2 md:col-start-auto md:justify-end">
                    {pendientes > 0 && <Etiqueta tono="ambar">{pendientes} por revisar</Etiqueta>}
                    {d.ruta ? <AbrirArchivo documento={d} /> : pendientes === 0 && <span className="text-[14px] text-gris">Ejemplo, sin archivo</span>}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
        {mas}
      </div>
    </>
  )
}
