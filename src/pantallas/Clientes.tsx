import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Avatar } from '../componentes/Avatar'
import { Buscador, useBusqueda, useTramo } from '../componentes/Buscador'
import { Cabecera } from '../componentes/Cabecera'
import { Campo, enfocarError, Selector, Texto } from '../componentes/Campo'
import { EnlaceCorreo } from '../componentes/EnlaceCorreo'
import { Flecha } from '../componentes/Flecha'
import { Icono } from '../componentes/Icono'
import { Segmentos } from '../componentes/Segmentos'
import { Volver } from '../componentes/Volver'
import { HOY } from '../datos/demo'
import { enlaceTelefono } from '../dominio/formato'
import { coincide, datosDeCliente, leerCliente, type Errores, type FormularioCliente } from '../dominio/gestion'
import { exportarCliente } from '../dominio/rgpd'
import type { Cliente } from '../dominio/tipos'
import { useEstado } from '../estado'
import { ListaExpedientes } from './Expedientes'
import { NoEncontrado } from './NoEncontrado'

const TIPOS = [['', 'Todos'], ['persona', 'Particulares'], ['empresa', 'Empresas']] as const

export function Clientes() {
  const { clientes, expedientes } = useEstado()
  const { q, parametros, cambiar } = useBusqueda()
  const tipo = parametros.get('tipo') ?? ''
  const hallados = clientes.filter((c) => coincide(q, datosDeCliente(c)))
  const lista = hallados.filter((c) => !tipo || c.tipo === tipo).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
  const { visibles, mas } = useTramo(lista, `${q}|${tipo}`)
  const cuenta = new Map<string, { abiertos: number; total: number }>()
  for (const e of expedientes) {
    const n = cuenta.get(e.cliente.id) ?? { abiertos: 0, total: 0 }
    cuenta.set(e.cliente.id, { abiertos: n.abiertos + Number(e.estado === 'abierto'), total: n.total + 1 })
  }
  const asuntos = (id: string) => {
    const { abiertos, total } = cuenta.get(id) ?? { abiertos: 0, total: 0 }
    if (total === 0) return 'Sin expedientes'
    if (abiertos === 0) return total === 1 ? '1 cerrado' : `${total} cerrados`
    return abiertos === 1 ? '1 abierto' : `${abiertos} abiertos`
  }

  return (
    <>
      <Cabecera titulo="Clientes" acciones={<Link to="/clientes/nuevo" className="boton boton-lleno"><Icono nombre="mas" />Nuevo cliente</Link>} />
      <div className="contenedor mt-5">
        <div className="flex flex-wrap items-center gap-3">
          <Buscador etiqueta="Nombre, NIF, correo o teléfono" valor={q} alCambiar={(v) => cambiar('q', v)} />
          <Segmentos etiqueta="Tipo de cliente" valor={tipo} alCambiar={(v) => cambiar('tipo', v)} opciones={TIPOS.map(([valor, nombre]) => ({ valor, nombre, cuenta: hallados.filter((c) => !valor || c.tipo === valor).length }))} />
        </div>
        <p role="status" className={q.trim() || lista.length === 0 ? 'mt-4 text-gris' : ''}>
          {q.trim() ? (lista.length ? `${lista.length} ${lista.length === 1 ? 'coincidencia' : 'coincidencias'}` : `Ningún cliente coincide con «${q.trim()}».`) : lista.length === 0 && (clientes.length ? 'No hay clientes de este tipo.' : 'Todavía no hay clientes. Crea el primero con Nuevo cliente.')}
        </p>
        {lista.length > 0 && (
          <ul className="tarjeta mt-4">
            {visibles.map((c) => (
              <li key={c.id} className="fila grid grid-cols-[36px_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 border-t border-trazo px-5 py-4 md:grid-cols-[36px_minmax(0,1.3fr)_minmax(0,1fr)_110px_auto]">
                <Avatar nombre={c.nombre} />
                <div className="min-w-0">
                  <h2 className="text-[20px] leading-tight wrap-anywhere"><Link to={`/clientes/${c.id}`} className="enlace-fila">{c.nombre} <Flecha /></Link></h2>
                  <p className="mt-0.5 text-[14px] text-gris">{c.tipo === 'empresa' ? 'Empresa' : 'Particular'}{c.nif && `, ${c.nif}`}<span className="md:hidden">. {asuntos(c.id)}</span></p>
                </div>
                <p className="hidden min-w-0 wrap-anywhere md:block">{c.tipo === 'empresa' && c.contacto !== c.nombre && <span className="line-clamp-1">{c.contacto}</span>}<span className="line-clamp-1 text-gris">{c.email || c.telefono || 'Sin datos de contacto'}</span></p>
                <p className="hidden text-gris md:block md:text-right">{asuntos(c.id)}</p>
                {/* Por encima del enlace que cubre la fila. */}
                <span className="relative z-1 flex w-20 justify-end">
                  {c.telefono && <a className="boton boton-icono" href={enlaceTelefono(c.telefono)} aria-label={`Llamar a ${c.contacto}`} title={c.telefono}><Icono nombre="telefono" /></a>}
                  {c.email && <EnlaceCorreo className="boton boton-icono" para={c.email} etiqueta={`Escribir a ${c.contacto}`}><Icono nombre="correo" /></EnlaceCorreo>}
                </span>
              </li>
            ))}
          </ul>
        )}
        {mas}
      </div>
    </>
  )
}

function descargar(nombre: string, texto: string) {
  const url = URL.createObjectURL(new Blob([texto], { type: 'application/json' }))
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = nombre
  enlace.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function PantallaCliente() {
  const { id } = useParams()
  const { clientes, expedientes } = useEstado()
  const c = clientes.find((x) => x.id === id)
  if (!c) return <NoEncontrado />
  const suyos = expedientes.filter((e) => e.cliente.id === c.id)
  const datos = [
    ['NIF', c.nif],
    ...(c.tipo === 'empresa' ? [['Persona de contacto', c.contacto]] : []),
    ['Notas', c.notas],
  ]

  return (
    <>
      <Cabecera titulo={c.nombre} previo={<Volver a="/clientes">Clientes</Volver>} acciones={<>
        {c.telefono && <a className="boton" href={enlaceTelefono(c.telefono)}><Icono nombre="telefono" />Llamar</a>}
        {c.email && <EnlaceCorreo className="boton" para={c.email}><Icono nombre="correo" />Escribir</EnlaceCorreo>}
        <Link to={`/expedientes/nuevo?cliente=${c.id}`} className="boton boton-lleno"><Icono nombre="mas" />Nuevo expediente</Link>
      </>}>
        <p className="mt-1.5 text-gris">{c.tipo === 'empresa' ? 'Empresa' : 'Particular'}</p>
      </Cabecera>
      <div className="contenedor mt-6 grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <section className="tarjeta min-w-0">
          <h2 className="px-5 pt-5 pb-3 text-[22px] leading-tight">Expedientes</h2>
          {suyos.length ? <ListaExpedientes lista={suyos} /> : <p className="border-t border-trazo px-5 py-6">Este cliente todavía no tiene expedientes.</p>}
        </section>
        <section className="tarjeta min-w-0 px-5 py-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-[22px] leading-tight">Datos</h2>
            <Link to={`/clientes/${c.id}/editar`} className="boton"><Icono nombre="editar" />Editar</Link>
          </div>
          <dl className="space-y-3">
            <div>
              <dt className="text-[13px] text-gris">Correo</dt>
              <dd className="wrap-anywhere">{c.email ? <EnlaceCorreo className="enlace" para={c.email}>{c.email}</EnlaceCorreo> : 'Sin registrar'}</dd>
            </div>
            <div>
              <dt className="text-[13px] text-gris">Teléfono</dt>
              <dd>{c.telefono ? <a className="enlace" href={enlaceTelefono(c.telefono)}>{c.telefono}</a> : 'Sin registrar'}</dd>
            </div>
            {datos.map(([nombre, valor]) => (
              <div key={nombre}>
                <dt className="text-[13px] text-gris">{nombre}</dt>
                <dd className="whitespace-pre-line wrap-anywhere">{valor || 'Sin registrar'}</dd>
              </div>
            ))}
          </dl>
          <button type="button" className="boton mt-6" onClick={() => descargar(`datos-${c.nif || 'cliente'}.json`, exportarCliente(c, expedientes, HOY))}>Descargar sus datos</button>
          <p className="mt-2 text-[14px] text-gris">Para una petición de acceso o portabilidad (RGPD). Sin notas internas. Revísalo antes de entregarlo: puede nombrar a otras personas.</p>
        </section>
      </div>
    </>
  )
}

const VACIO: FormularioCliente = { tipo: 'persona', nombre: '', nif: '', contacto: '', email: '', telefono: '', notas: '' }

export function EditarCliente() {
  const { id } = useParams()
  const { clientes, guardarCliente } = useEstado()
  const navegar = useNavigate()
  const previo = clientes.find((x) => x.id === id)
  const [tipo, setTipo] = useState<Cliente['tipo']>(previo?.tipo ?? 'persona')
  const [errores, setErrores] = useState<Errores<FormularioCliente>>({})
  if (id && !previo) return <NoEncontrado />
  const inicial = previo ?? VACIO
  const volver = previo ? `/clientes/${previo.id}` : '/clientes'

  const enviar = async (formulario: HTMLFormElement) => {
    const f = { ...VACIO, ...Object.fromEntries(new FormData(formulario)) } as FormularioCliente
    const r = leerCliente(f, clientes, previo?.id ?? crypto.randomUUID())
    if (r.errores) {
      setErrores(r.errores)
      return enfocarError(formulario, r.errores)
    }
    setErrores({})
    if (await guardarCliente(r.valor)) navegar(`/clientes/${r.valor.id}`, { replace: true })
  }

  return (
    <>
      <Cabecera titulo={previo ? 'Editar cliente' : 'Nuevo cliente'} previo={<Volver a={volver}>{previo ? previo.nombre : 'Clientes'}</Volver>} />
      <form noValidate className="contenedor mt-6" onSubmit={(ev) => { ev.preventDefault(); void enviar(ev.currentTarget) }}>
        <div className="tarjeta grid max-w-[820px] gap-x-6 gap-y-6 p-5 sm:grid-cols-2 sm:p-7">
          <Selector id="tipo" etiqueta="Tipo de cliente" value={tipo} onChange={(ev) => setTipo(ev.target.value as Cliente['tipo'])}>
            <option value="persona">Particular</option>
            <option value="empresa">Empresa</option>
          </Selector>
          <Campo id="nif" etiqueta="NIF" opcional defaultValue={inicial.nif} error={errores.nif} autoComplete="off" />
          <Campo id="nombre" etiqueta={tipo === 'empresa' ? 'Razón social' : 'Nombre y apellidos'} ancho defaultValue={inicial.nombre} error={errores.nombre} autoComplete="off" />
          {tipo === 'empresa' && <Campo id="contacto" etiqueta="Persona de contacto" opcional ancho defaultValue={inicial.contacto === inicial.nombre ? '' : inicial.contacto} error={errores.contacto} autoComplete="off" />}
          <Campo id="email" etiqueta="Correo" opcional type="email" defaultValue={inicial.email} error={errores.email} autoComplete="off" />
          <Campo id="telefono" etiqueta="Teléfono" opcional type="tel" defaultValue={inicial.telefono} error={errores.telefono} autoComplete="off" />
          <Texto id="notas" etiqueta="Notas" opcional ancho defaultValue={inicial.notas} error={errores.notas} />
        </div>
        <div className="mt-5 flex gap-2">
          <button type="submit" className="boton boton-lleno">{previo ? 'Guardar cambios' : 'Crear cliente'}</button>
          <Link to={volver} className="boton boton-discreto">Cancelar</Link>
        </div>
      </form>
    </>
  )
}
