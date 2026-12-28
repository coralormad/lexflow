import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { AvisoConflicto } from '../componentes/AvisoConflicto'
import { Buscador, useBusqueda } from '../componentes/Buscador'
import { Cabecera } from '../componentes/Cabecera'
import { Campo, enfocarError, Selector } from '../componentes/Campo'
import { COLOR_PLAZO } from '../componentes/colorPlazo'
import { Flecha } from '../componentes/Flecha'
import { EQUIPO, HOY } from '../datos/demo'
import { anotarConflictos, buscarConflictos } from '../dominio/conflictos'
import { fechaCorta } from '../dominio/formato'
import { coincide, datosDeExpediente, FASES, leerExpediente, MATERIAS, type Errores, type FormularioExpediente } from '../dominio/gestion'
import { estadoPlazo, textoPlazo } from '../dominio/plazos'
import type { Expediente } from '../dominio/tipos'
import { useEstado } from '../estado'
import { NoEncontrado } from './NoEncontrado'

export const ListaExpedientes = ({ lista }: { lista: Expediente[] }) => (
  <ul>
    {lista.map((e) => (
      <li key={e.id} className="fila grid gap-x-10 gap-y-1 border-t border-linea py-5 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_170px]">
        <div className="min-w-0">
          <h3 className="text-[22px] leading-tight wrap-anywhere"><Link to={`/expedientes/${e.id}`} className="enlace-fila">{e.titulo} <Flecha /></Link></h3>
          <p className="mt-1 text-gris wrap-anywhere">{e.referencia}, {e.cliente.nombre}</p>
        </div>
        <p>{e.materia}<span className="block text-gris">{e.fase}</span></p>
        <p className="md:text-right">
          {e.estado === 'cerrado' ? <span className="text-gris">Cerrado</span> : e.ficha.fechaLimite ? <span className={COLOR_PLAZO[estadoPlazo(e.ficha.fechaLimite, HOY)]}>{textoPlazo(e.ficha.fechaLimite, HOY)}<span className="block text-[14px] text-gris">{fechaCorta(e.ficha.fechaLimite)}</span></span> : <span className="text-gris">Sin vencimiento</span>}
          <span className="block text-gris">{e.responsable}</span>
        </p>
      </li>
    ))}
  </ul>
)

export function Expedientes() {
  const { expedientes } = useEstado()
  const { q, parametros, cambiar } = useBusqueda()
  const estado = parametros.get('estado') ?? 'abierto'
  const delEstado = expedientes.filter((e) => estado === 'todos' || e.estado === estado)
  const lista = delEstado.filter((e) => coincide(q, datosDeExpediente(e))).sort((a, b) => b.referencia.localeCompare(a.referencia))
  const otros = q.trim() && estado !== 'todos' ? expedientes.filter((e) => e.estado !== estado && coincide(q, datosDeExpediente(e))).length : 0
  const abiertos = expedientes.filter((e) => e.estado === 'abierto').length

  return (
    <>
      <Cabecera titulo="Expedientes" previo={<p>{abiertos} {abiertos === 1 ? 'abierto' : 'abiertos'}</p>} />
      <div className="contenedor mt-10">
        <div className="flex flex-wrap items-end gap-4">
          <Buscador etiqueta="Buscar por referencia, título, cliente o parte contraria" valor={q} alCambiar={(v) => cambiar('q', v)} />
          <div>
            <label htmlFor="estado" className="mb-1.5 block font-medium text-marino">Estado</label>
            <select id="estado" className="campo" value={estado} onChange={(ev) => cambiar('estado', ev.target.value === 'abierto' ? '' : ev.target.value)}>
              <option value="abierto">Abiertos</option>
              <option value="cerrado">Cerrados</option>
              <option value="todos">Todos</option>
            </select>
          </div>
          <Link to="/expedientes/nuevo" className="boton boton-lleno sm:ml-auto">Nuevo expediente</Link>
        </div>
        <p role="status" className="mt-6 text-gris">
          {q.trim() ? (lista.length ? `${lista.length} de ${delEstado.length}` : `Ningún expediente coincide con «${q.trim()}».`) : lista.length === 0 && 'No hay expedientes en este estado.'}
          {otros > 0 && <button type="button" className="enlace ml-2" onClick={() => cambiar('estado', 'todos')}>Ver {otros} en otro estado</button>}
        </p>
        <div className="mt-2"><ListaExpedientes lista={lista} /></div>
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
      <Cabecera titulo={e ? 'Editar expediente' : 'Nuevo expediente'} previo={<Link to={volver} className="enlace text-crema">Volver</Link>}>
        <p className="mt-5 text-[17px]">{e ? e.referencia : 'La referencia se asigna al crearlo'}</p>
      </Cabecera>
      <form noValidate className="contenedor mt-10" onSubmit={(ev) => { ev.preventDefault(); void enviar(ev.currentTarget) }}>
        <div className="grid max-w-[820px] gap-x-6 gap-y-6 sm:grid-cols-2">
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
          <h2 className="mt-4 border-t border-marino/30 pt-6 text-[24px] leading-tight sm:col-span-2">Datos del asunto</h2>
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
        <div className="mt-8 flex gap-2">
          <button type="submit" className="boton boton-lleno">{e ? 'Guardar cambios' : 'Crear expediente'}</button>
          <Link to={volver} className="boton boton-discreto">Cancelar</Link>
        </div>
      </form>
    </>
  )
}
