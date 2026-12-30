import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { AvisoConflicto } from '../componentes/AvisoConflicto'
import { Avatar } from '../componentes/Avatar'
import { Buscador, useBusqueda, useTramo } from '../componentes/Buscador'
import { Cabecera } from '../componentes/Cabecera'
import { Campo, enfocarError, Selector } from '../componentes/Campo'
import { Etiqueta, EtiquetaPlazo } from '../componentes/Etiqueta'
import { Flecha } from '../componentes/Flecha'
import { Icono } from '../componentes/Icono'
import { Progreso } from '../componentes/Progreso'
import { Segmentos } from '../componentes/Segmentos'
import { Volver } from '../componentes/Volver'
import { EQUIPO } from '../datos/demo'
import { anotarConflictos, buscarConflictos } from '../dominio/conflictos'
import { fechaCorta } from '../dominio/formato'
import { coincide, datosDeExpediente, FASES, leerExpediente, MATERIAS, type Errores, type FormularioExpediente } from '../dominio/gestion'
import { avance, ordenar, type Orden } from '../dominio/panel'
import type { Expediente } from '../dominio/tipos'
import { useEstado } from '../estado'
import { NoEncontrado } from './NoEncontrado'

export const ListaExpedientes = ({ lista }: { lista: Expediente[] }) => (
  <ul>
    {lista.map((e) => {
      const { documentos, tareas } = avance(e)
      return (
        <li key={e.id} className="fila grid items-center gap-x-8 gap-y-3 border-t border-trazo px-5 py-4 md:grid-cols-[minmax(0,1fr)_170px_170px]">
          <div className="min-w-0">
            <h3 className="text-[20px] leading-tight wrap-anywhere"><Link to={`/expedientes/${e.id}`} className="enlace-fila">{e.titulo} <Flecha /></Link></h3>
            <p className="mt-0.5 text-gris wrap-anywhere">{e.referencia}, {e.cliente.nombre}</p>
            <p className="mt-2 flex flex-wrap items-center gap-1.5"><Etiqueta>{e.materia}</Etiqueta><Etiqueta>{e.fase}</Etiqueta></p>
          </div>
          <div className="flex gap-x-6 gap-y-2 *:flex-1 md:flex-col">
            <Progreso nombre="Documentos" avance={documentos} />
            <Progreso nombre="Tareas" avance={tareas} />
            {documentos.total + tareas.total === 0 && <p className="text-[14px] text-gris">Sin tareas ni documentos pedidos</p>}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 md:flex-col md:items-end">
            {e.estado === 'cerrado' ? <Etiqueta>Cerrado</Etiqueta> : e.ficha.fechaLimite ? <span className="md:text-right"><EtiquetaPlazo fecha={e.ficha.fechaLimite} /><span className="mt-0.5 block text-[14px] text-gris">{fechaCorta(e.ficha.fechaLimite)}</span></span> : <span className="text-[14px] text-gris">Sin vencimiento</span>}
            <span className="flex min-w-0 items-center gap-2 text-[14px] text-gris"><Avatar nombre={e.responsable} className="avatar-pequeno" /><span className="line-clamp-1 min-w-0 wrap-anywhere">{e.responsable}</span></span>
          </div>
        </li>
      )
    })}
  </ul>
)

const ESTADOS = [['abierto', 'Abiertos'], ['cerrado', 'Cerrados'], ['todos', 'Todos']] as const

export function Expedientes() {
  const { expedientes } = useEstado()
  const { q, parametros, cambiar } = useBusqueda()
  const estado = parametros.get('estado') ?? 'abierto'
  const responsable = parametros.get('responsable') ?? ''
  const orden = (parametros.get('orden') ?? 'reciente') as Orden
  const responsables = [...new Set([...expedientes.map((e) => e.responsable), ...(responsable ? [responsable] : [])])].sort((a, b) => a.localeCompare(b, 'es'))
  const hallados = expedientes.filter((e) => (!responsable || e.responsable === responsable) && coincide(q, datosDeExpediente(e)))
  const lista = ordenar(hallados.filter((e) => estado === 'todos' || e.estado === estado), orden)
  const otros = hallados.length - lista.length
  const filtrado = Boolean(q.trim() || responsable)
  const { visibles, mas } = useTramo(lista, [q, estado, responsable, orden].join('|'))

  return (
    <>
      <Cabecera titulo="Expedientes" acciones={<Link to="/expedientes/nuevo" className="boton boton-lleno"><Icono nombre="mas" />Nuevo expediente</Link>} />
      <div className="contenedor mt-5">
        <div className="flex flex-wrap items-center gap-3">
          <Buscador etiqueta="Referencia, título, cliente o parte contraria" valor={q} alCambiar={(v) => cambiar('q', v)} />
          <Segmentos etiqueta="Estado" valor={estado} alCambiar={(v) => cambiar('estado', v === 'abierto' ? '' : v)}
            opciones={ESTADOS.map(([valor, nombre]) => ({ valor, nombre, cuenta: hallados.filter((e) => valor === 'todos' || e.estado === valor).length }))} />
          <div className="flex min-w-0 flex-wrap gap-3 md:ml-auto">
            {responsables.length > 1 && (
              <label className="min-w-0"><span className="sr-only">Responsable</span>
                <select className="campo max-w-[220px]" value={responsable} onChange={(ev) => cambiar('responsable', ev.target.value)}>
                  <option value="">Todo el equipo</option>
                  {responsables.map((r) => <option key={r}>{r}</option>)}
                </select>
              </label>
            )}
            <label><span className="sr-only">Ordenar por</span>
              <select className="campo" value={orden} onChange={(ev) => cambiar('orden', ev.target.value === 'reciente' ? '' : ev.target.value)}>
                <option value="reciente">Más recientes</option>
                <option value="vencimiento">Vencen antes</option>
                <option value="cliente">Por cliente</option>
              </select>
            </label>
          </div>
        </div>
        <p role="status" className={filtrado || lista.length === 0 ? 'mt-4 text-gris' : ''}>
          {filtrado ? (lista.length ? `${lista.length} ${lista.length === 1 ? 'coincidencia' : 'coincidencias'}` : q.trim() ? `Ningún expediente coincide con «${q.trim()}».` : 'Nada con estos filtros.') : lista.length === 0 && 'No hay expedientes en este estado.'}
          {filtrado && otros > 0 && <button type="button" className="enlace ml-2" onClick={() => cambiar('estado', 'todos')}>Ver {otros} en otro estado</button>}
        </p>
        {lista.length > 0 && <div className="tarjeta mt-4"><ListaExpedientes lista={visibles} /></div>}
        {mas}
      </div>
    </>
  )
}

const conActual = (lista: string[], actual?: string) => (actual && !lista.includes(actual) ? [actual, ...lista] : lista)
const Opciones = ({ lista }: { lista: string[] }) => lista.map((x) => <option key={x}>{x}</option>)

export function EditarExpediente() {
  const { id } = useParams()
  const { clientes, expedientes, crearExpediente, guardarExpediente } = useEstado()
  const { parametros } = useBusqueda()
  const navegar = useNavigate()
  const [errores, setErrores] = useState<Errores<FormularioExpediente>>({})
  const [partes, setPartes] = useState<{ clienteId: string; contrario: string } | null>(null)
  const [revisado, setRevisado] = useState('')
  const [faltaRevisar, setFaltaRevisar] = useState(false)
  const e = expedientes.find((x) => x.id === id)
  if (id && !e) return <NoEncontrado />
  const delCliente = clientes.find((c) => c.id === parametros.get('cliente'))
  const volver = e ? `/expedientes/${e.id}` : delCliente ? `/clientes/${delCliente.id}` : '/expedientes'

  // La comprobación salta sola al elegir cliente o escribir la parte contraria. Lo ya guardado no se vuelve a preguntar.
  const { clienteId, contrario } = partes ?? { clienteId: e?.cliente.id ?? delCliente?.id ?? '', contrario: e?.ficha.contrario ?? '' }
  const cambian = !e || clienteId !== e.cliente.id || contrario.trim() !== (e.ficha.contrario ?? '')
  const conflictos = cambian ? buscarConflictos(clientes.find((c) => c.id === clienteId), contrario, clientes, expedientes, e?.id) : []
  // Si cambian las coincidencias, hay que volver a confirmar.
  const huella = conflictos.map((c) => c.nivel + c.texto).join('|')
  const confirmado = !huella || revisado === huella

  const enviar = async (formulario: HTMLFormElement) => {
    const f = { estado: 'abierto', ...Object.fromEntries(new FormData(formulario)) } as FormularioExpediente
    const r = leerExpediente(f, clientes)
    if (r.errores) {
      setErrores(r.errores)
      return enfocarError(formulario, r.errores)
    }
    setErrores({})
    if (!confirmado) {
      setFaltaRevisar(true)
      return enfocarError(formulario, { revisado: true })
    }
    const nota = huella ? anotarConflictos(conflictos) : undefined
    const destino = e ? (await guardarExpediente(e.id, r.valor, nota)) && e.id : await crearExpediente(r.valor, nota)
    if (destino) navegar(`/expedientes/${destino}`, { replace: true })
  }

  return (
    <>
      <Cabecera titulo={e ? 'Editar expediente' : 'Nuevo expediente'} previo={<Volver a={volver}>{e ? e.titulo : delCliente ? delCliente.nombre : 'Expedientes'}</Volver>}>
        <p className="mt-1.5 text-gris">{e ? e.referencia : 'La referencia se asigna al crearlo'}</p>
      </Cabecera>
      <form noValidate className="contenedor mt-6" onSubmit={(ev) => { ev.preventDefault(); void enviar(ev.currentTarget) }}>
        <div className="tarjeta grid max-w-[820px] gap-x-6 gap-y-6 p-5 sm:grid-cols-2 sm:p-7">
          <Selector id="clienteId" etiqueta="Cliente" ancho defaultValue={e?.cliente.id ?? delCliente?.id ?? ''} error={errores.clienteId} onChange={(ev) => setPartes({ clienteId: ev.target.value, contrario })}>
            <option value="" disabled>Elige un cliente</option>
            {clientes.toSorted((a, b) => a.nombre.localeCompare(b.nombre, 'es')).map((c) => <option key={c.id} value={c.id}>{c.nombre}{c.nif && ` (${c.nif})`}</option>)}
          </Selector>
          {!e && <p className="-mt-3 sm:col-span-2">¿No está en la lista? <Link to="/clientes/nuevo" className="enlace">Crear cliente</Link></p>}
          <Campo id="titulo" etiqueta="Título" ancho defaultValue={e?.titulo} error={errores.titulo} autoComplete="off" />
          <Selector id="materia" etiqueta="Materia" defaultValue={e?.materia ?? 'Civil'}><Opciones lista={conActual(MATERIAS, e?.materia)} /></Selector>
          <Selector id="fase" etiqueta="Fase" defaultValue={e?.fase ?? 'Estudio'}><Opciones lista={conActual(FASES, e?.fase)} /></Selector>
          <Selector id="responsable" etiqueta="Responsable" defaultValue={e?.responsable ?? EQUIPO[0]}><Opciones lista={conActual(EQUIPO, e?.responsable)} /></Selector>
          {e && (
            <Selector id="estado" etiqueta="Estado" defaultValue={e.estado} ayuda="Al cerrarlo deja de aparecer en el Radar">
              <option value="abierto">Abierto</option>
              <option value="cerrado">Cerrado</option>
            </Selector>
          )}
          <h2 className="mt-4 border-t border-trazo pt-6 text-[22px] leading-tight sm:col-span-2">Datos del asunto</h2>
          <Campo id="contrario" etiqueta="Parte contraria" opcional defaultValue={e?.ficha.contrario ?? ''} error={errores.contrario} autoComplete="off" onChange={(ev) => setPartes({ clienteId, contrario: ev.target.value })} />
          <Campo id="cuantia" etiqueta="Cuantía en euros" opcional inputMode="decimal" defaultValue={e?.ficha.cuantia ? e.ficha.cuantia.replace('.', ',') : ''} error={errores.cuantia} autoComplete="off" />
          <div role="status" className="empty:hidden sm:col-span-2">
            {conflictos.length > 0 ? <AvisoConflicto conflictos={conflictos} /> : cambian && clienteId && contrario.trim() && <p className="text-ok">Sin coincidencias entre tus clientes y las partes contrarias de otros expedientes.</p>}
          </div>
          {huella && (
            <div className="sm:col-span-2">
              <label className="flex items-start gap-3 py-1 font-medium text-marino">
                <input id="revisado" type="checkbox" className="mt-0.5 size-5 shrink-0 accent-marino" checked={confirmado} aria-invalid={faltaRevisar && !confirmado ? true : undefined} aria-describedby="revisado-nota" onChange={(ev) => setRevisado(ev.target.checked ? huella : '')} />
                Lo he comprobado y quiero continuar
              </label>
              <p id="revisado-nota" className={`mt-1 text-[14px] ${faltaRevisar && !confirmado ? 'text-alerta' : 'text-gris'}`}>{faltaRevisar && !confirmado ? 'Márcalo para poder guardar' : 'Quedará anotado en la cronología'}</p>
            </div>
          )}
          <Campo id="organo" etiqueta="Órgano judicial" opcional ancho defaultValue={e?.ficha.organo ?? ''} error={errores.organo} autoComplete="off" />
          <Campo id="procurador" etiqueta="Representación procesal" opcional ancho defaultValue={e?.ficha.procurador ?? ''} error={errores.procurador} autoComplete="off" />
          <Campo id="fechaLimite" etiqueta="Próximo vencimiento" opcional type="date" min="2000-01-01" max="2100-12-31" defaultValue={e?.ficha.fechaLimite ?? ''} error={errores.fechaLimite} ayuda="Introduce la fecha tú: LexFlow no calcula plazos" />
          <Campo id="asuntoVencimiento" etiqueta="Qué vence" opcional defaultValue={e?.asuntoVencimiento ?? ''} error={errores.asuntoVencimiento} autoComplete="off" />
        </div>
        <div className="mt-5 flex gap-2">
          <button type="submit" className="boton boton-lleno">{e ? 'Guardar cambios' : 'Crear expediente'}</button>
          <Link to={volver} className="boton boton-discreto">Cancelar</Link>
        </div>
      </form>
    </>
  )
}
