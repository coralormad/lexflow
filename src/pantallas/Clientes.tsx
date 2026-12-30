import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Buscador, useBusqueda } from '../componentes/Buscador'
import { Cabecera } from '../componentes/Cabecera'
import { Campo, enfocarError, Selector, Texto } from '../componentes/Campo'
import { EnlaceCorreo } from '../componentes/EnlaceCorreo'
import { Flecha } from '../componentes/Flecha'
import { HOY } from '../datos/demo'
import { enlaceTelefono } from '../dominio/formato'
import { coincide, datosDeCliente, leerCliente, type Errores, type FormularioCliente } from '../dominio/gestion'
import { exportarCliente } from '../dominio/rgpd'
import type { Cliente } from '../dominio/tipos'
import { useEstado } from '../estado'
import { ListaExpedientes } from './Expedientes'
import { NoEncontrado } from './NoEncontrado'

export function Clientes() {
  const { clientes, expedientes } = useEstado()
  const { q, cambiar } = useBusqueda()
  const lista = clientes.filter((c) => coincide(q, datosDeCliente(c))).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))

  return (
    <>
      <Cabecera titulo="Clientes" previo={<p>{clientes.length} {clientes.length === 1 ? 'ficha' : 'fichas'}</p>} />
      <div className="contenedor mt-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <Buscador etiqueta="Buscar por nombre, NIF, correo o teléfono" valor={q} alCambiar={(v) => cambiar('q', v)} />
          <Link to="/clientes/nuevo" className="boton boton-lleno">Nuevo cliente</Link>
        </div>
        <p role="status" className="mt-6 text-gris">
          {q.trim() ? (lista.length ? `${lista.length} de ${clientes.length}` : `Ningún cliente coincide con «${q.trim()}».`) : clientes.length === 0 && 'Todavía no hay clientes. Crea el primero con Nuevo cliente.'}
        </p>
        <ul className="mt-2">
          {lista.map((c) => {
            const n = expedientes.filter((e) => e.cliente.id === c.id).length
            return (
              <li key={c.id} className="fila grid gap-x-10 gap-y-1 border-t border-linea py-5 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_130px]">
                <div className="min-w-0">
                  <h2 className="text-[22px] leading-tight wrap-anywhere"><Link to={`/clientes/${c.id}`} className="enlace-fila">{c.nombre} <Flecha /></Link></h2>
                  <p className="mt-1 text-gris">{c.tipo === 'empresa' ? 'Empresa' : 'Particular'}{c.nif && `, ${c.nif}`}</p>
                </div>
                <p className="relative z-1 justify-self-start wrap-anywhere">{c.tipo === 'empresa' && c.contacto !== c.nombre && <span className="block">{c.contacto}</span>}{c.email || c.telefono || <span className="text-gris">Sin datos de contacto</span>}</p>
                <p className="text-gris md:text-right">{n === 0 ? 'Sin expedientes' : n === 1 ? '1 expediente' : `${n} expedientes`}</p>
              </li>
            )
          })}
        </ul>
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
      <Cabecera titulo={c.nombre} previo={<Link to="/clientes" className="enlace text-crema">Volver a Clientes</Link>}>
        <p className="mt-5 text-[17px]">{c.tipo === 'empresa' ? 'Empresa' : 'Particular'}</p>
      </Cabecera>
      <div className="contenedor mt-10 grid gap-x-14 gap-y-12 xl:grid-cols-[minmax(0,1fr)_320px]">
        <section>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[28px] leading-tight">Expedientes</h2>
            <Link to={`/expedientes/nuevo?cliente=${c.id}`} className="boton boton-lleno">Nuevo expediente</Link>
          </div>
          {suyos.length ? <ListaExpedientes lista={suyos} /> : <p>Este cliente todavía no tiene expedientes.</p>}
        </section>
        <section className="border-t border-marino/30 pt-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-[24px] leading-tight">Datos</h2>
            <Link to={`/clientes/${c.id}/editar`} className="boton">Editar</Link>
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
      <Cabecera titulo={previo ? 'Editar cliente' : 'Nuevo cliente'} previo={<Link to={volver} className="enlace text-crema">{previo ? 'Volver a la ficha' : 'Volver a Clientes'}</Link>} />
      <form noValidate className="contenedor mt-10" onSubmit={(ev) => { ev.preventDefault(); void enviar(ev.currentTarget) }}>
        <div className="grid max-w-[820px] gap-x-6 gap-y-6 sm:grid-cols-2">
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
        <div className="mt-8 flex gap-2">
          <button type="submit" className="boton boton-lleno">{previo ? 'Guardar cambios' : 'Crear cliente'}</button>
          <Link to={volver} className="boton boton-discreto">Cancelar</Link>
        </div>
      </form>
    </>
  )
}
