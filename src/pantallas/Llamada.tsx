import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Anotar } from '../componentes/Anotar'
import { Avatar } from '../componentes/Avatar'
import { Buscador, useBusqueda } from '../componentes/Buscador'
import { Cabecera } from '../componentes/Cabecera'
import { COLOR_PLAZO } from '../componentes/colorPlazo'
import { Contactar } from '../componentes/Contactar'
import { Icono } from '../componentes/Icono'
import { HOY } from '../datos/demo'
import { fechaConDia, fechaCorta } from '../dominio/formato'
import { estadoPlazo, textoPlazo } from '../dominio/plazos'
import { calcularSenales, siguienteActuacion } from '../dominio/radar'
import { buscarLlamada, situacion } from '../dominio/situacion'
import type { Cliente, Expediente } from '../dominio/tipos'
import { useEstado } from '../estado'

const VISIBLES = 8

export function Llamada() {
  const { clientes, expedientes, consultas } = useEstado()
  const { q, parametros, cambiar } = useBusqueda()
  const [, setParametros] = useSearchParams()
  const r = buscarLlamada(q, clientes, expedientes, consultas)
  const elegido = r.clientes.length === 1 ? r.clientes[0] : r.clientes.find((c) => c.id === parametros.get('cliente'))
  const elegidoAMano = elegido !== undefined && r.clientes.length > 1
  const nada = q.trim().length > 1 && r.clientes.length + r.consultas.length + r.contrarios.length === 0

  return (
    <>
      <Cabecera titulo="¿Quién llama?">
        <p className="mt-1.5 max-w-[60ch] text-gris">Su asunto, lo que falta y lo que viene, en una sola pantalla.</p>
      </Cabecera>
      <div className="contenedor mt-5">
        <Buscador grande etiqueta="Nombre, teléfono, NIF, correo o referencia" valor={q} alCambiar={(v) => setParametros(v ? { q: v } : {}, { replace: true })} />
        <div role="status" className="mt-4">
          {nada && <p>Nadie coincide con «{q.trim()}». Prueba con otro dato o <Link to="/clientes/nuevo" className="enlace">crea el cliente</Link>.</p>}
          {!elegido && r.clientes.length > 1 && <p className="text-gris">{r.clientes.length} clientes coinciden. Elige quién llama.</p>}
          {elegidoAMano && <button type="button" className="boton" onClick={() => cambiar('cliente', '')}>Elegir a otra persona</button>}
        </div>

        {r.contrarios.length > 0 && !elegidoAMano && (
          <div className="mt-4 max-w-[820px] rounded-[14px] border border-alerta/40 bg-white p-4">
            <p className="font-semibold text-alerta">Puede ser la parte contraria</p>
            <ul className="mt-2 space-y-1.5">
              {r.contrarios.slice(0, VISIBLES).map((e) => <li key={e.id} className="wrap-anywhere">{e.ficha.contrario}, en <Link to={`/expedientes/${e.id}`} className="enlace">{e.referencia}</Link></li>)}
            </ul>
            <p className="mt-2 text-[14px] text-gris">Comprueba quién llama antes de contarle nada del asunto.</p>
          </div>
        )}

        {!elegido && r.clientes.length > 1 && (
          <ul className="tarjeta mt-4 max-w-[820px]">
            {r.clientes.slice(0, VISIBLES).map((c) => (
              <li key={c.id} className="flex items-center gap-4 border-t border-trazo px-4 py-3 first:border-t-0">
                <Avatar nombre={c.nombre} />
                <span className="min-w-0 flex-1 wrap-anywhere"><span className="font-medium text-marino">{c.nombre}</span><span className="block text-gris">{c.tipo === 'empresa' && c.contacto !== c.nombre && `${c.contacto}, `}{c.telefono || 'sin teléfono'}</span></span>
                <button type="button" className="boton shrink-0" aria-label={`Elegir a ${c.nombre}`} onClick={() => cambiar('cliente', c.id)}>Elegir</button>
              </li>
            ))}
            {r.clientes.length > VISIBLES && <li className="border-t border-trazo px-4 py-3 text-gris">Y {r.clientes.length - VISIBLES} más. Escribe algo más para acotar.</li>}
          </ul>
        )}

        {r.consultas.length > 0 && !elegidoAMano && (
          <section className="tarjeta mt-4 max-w-[820px] px-5 py-4">
            <h2 className="text-[20px] leading-tight">Escribió desde la web</h2>
            <ul className="mt-3">{r.consultas.slice(0, VISIBLES).map((c) => <li key={c.id} className="py-1 wrap-anywhere">{c.nombre}, {fechaCorta(c.fecha)}. <Link to={`/consultas/${c.id}`} className="enlace">Leer su consulta</Link></li>)}</ul>
          </section>
        )}

        {elegido && <Ficha key={elegido.id} cliente={elegido} suyos={expedientes.filter((e) => e.cliente.id === elegido.id)} />}
      </div>
    </>
  )
}

function Ficha({ cliente: c, suyos }: { cliente: Cliente; suyos: Expediente[] }) {
  const abiertos = suyos.filter((e) => e.estado === 'abierto')
  const cerrados = suyos.filter((e) => e.estado === 'cerrado')
  return (
    <div className="mt-5">
      <section className="tarjeta flex gap-4 p-5 sm:p-6">
        <Avatar nombre={c.nombre} className="avatar-grande" />
        <div className="min-w-0">
        <h2 className="text-[26px] leading-tight wrap-anywhere"><Link to={`/clientes/${c.id}`} className="underline-offset-4 hover:underline">{c.nombre}</Link></h2>
        <p className="mt-1 text-gris wrap-anywhere">{[c.tipo === 'empresa' && c.contacto !== c.nombre && c.contacto, c.telefono, c.email].filter(Boolean).join(', ') || 'Sin datos de contacto'}</p>
        <p className="mt-3">{c.nif ? <>Para confirmar quién es, pídele el NIF: <span className="font-medium text-marino">{c.nif}</span></> : 'No tiene NIF registrado: confirma quién es de otra forma.'}</p>
        {c.notas && <p className="mt-3 line-clamp-3 max-w-[75ch] whitespace-pre-line wrap-anywhere">{c.notas}</p>}
        </div>
      </section>
      {abiertos.length === 0 && <p className="mt-8">No tiene expedientes abiertos. <Link to={`/expedientes/nuevo?cliente=${c.id}`} className="enlace">Abrir uno</Link></p>}
      {abiertos.map((e) => <Asunto key={e.id} expediente={e} />)}
      {cerrados.length > 0 && (
        <section className="tarjeta mt-4 px-5 py-4">
          <h3 className="text-[20px]">Cerrados</h3>
          <ul className="mt-2">{cerrados.map((e) => <li key={e.id} className="py-1 wrap-anywhere"><Link to={`/expedientes/${e.id}`} className="enlace">{e.titulo}</Link>, {e.referencia}</li>)}</ul>
        </section>
      )}
    </div>
  )
}

function Asunto({ expediente: e }: { expediente: Expediente }) {
  const [anotar, setAnotar] = useState(false)
  const { ultima, faltan, fechas } = situacion(e)
  const accion = siguienteActuacion(e, calcularSenales(e, HOY))
  return (
    <section className="tarjeta mt-4 p-5 sm:p-7">
      {anotar && <Anotar tipo="actuacion" expediente={e} alCerrar={() => setAnotar(false)} />}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1 basis-[260px]">
          <h3 className="text-[22px] leading-tight wrap-anywhere"><Link to={`/expedientes/${e.id}`} className="underline-offset-4 hover:underline">{e.titulo}</Link></h3>
          <p className="mt-1 text-gris">{e.referencia}, fase de {e.fase.toLowerCase()}. Lo lleva {e.responsable}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Contactar expediente={e} />
          <button type="button" className="boton boton-lleno" aria-label={`Anotar la llamada en ${e.titulo}`} onClick={() => setAnotar(true)}><Icono nombre="nota" />Anotar la llamada</button>
        </div>
      </div>
      <dl className="mt-5 border-t border-trazo pt-5 grid gap-x-10 gap-y-6 md:grid-cols-2">
        <div className="min-w-0">
          <dt className="text-[13px] text-gris">Lo último que pasó</dt>
          <dd className="mt-1 wrap-anywhere">{ultima ? <><span className="line-clamp-4 whitespace-pre-line">{ultima.texto}</span><span className="text-gris">{fechaCorta(ultima.fecha)}</span></> : 'Todavía no hay novedades'}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[13px] text-gris">Documentos que faltan</dt>
          <dd className="mt-1 wrap-anywhere">
            {faltan.length === 0 ? <span className="text-ok">Ninguno</span> : (
              <ul className="space-y-1">
                {faltan.slice(0, VISIBLES).map((r) => <li key={r.id}>{r.nombre}<span className="text-gris">, {r.solicitadoEl ? `solicitado el ${fechaCorta(r.solicitadoEl)}` : 'sin solicitar'}</span></li>)}
                {faltan.length > VISIBLES && <li className="text-gris">Y {faltan.length - VISIBLES} más</li>}
              </ul>
            )}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[13px] text-gris">Próximas fechas</dt>
          <dd className="mt-1 wrap-anywhere">
            {fechas.length === 0 ? 'Ninguna registrada' : (
              <ul className="space-y-1">
                {fechas.slice(0, 3).map((f) => <li key={f.tipo + f.id}><span className={COLOR_PLAZO[estadoPlazo(f.fecha, HOY)]}>{fechaConDia(f.fecha)}. {textoPlazo(f.fecha, HOY)}</span><span className="block">{f.texto}</span></li>)}
                {fechas.length > 3 && <li className="text-gris">Y {fechas.length - 3} más</li>}
              </ul>
            )}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[13px] text-gris">Siguiente actuación del despacho</dt>
          <dd className="mt-1 wrap-anywhere">{accion?.recomendacion ?? 'Nada urgente: el expediente está al día'}</dd>
        </div>
      </dl>
    </section>
  )
}
