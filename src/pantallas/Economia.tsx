import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { useTramo } from '../componentes/Buscador'
import { Cabecera } from '../componentes/Cabecera'
import { EmitirMinuta, euros, Totales } from '../componentes/EmitirMinuta'
import { Icono } from '../componentes/Icono'
import { useEconomia } from '../componentes/useEconomia'
import { Volver } from '../componentes/Volver'
import { DESPACHO } from '../datos/despacho'
import { cambiarMinuta } from '../datos/economia'
import { mostrarDuracion, rentabilidad, resumen, type Minuta } from '../dominio/economia'
import { fechaCorta, fechaEscrita } from '../dominio/formato'
import type { Expediente } from '../dominio/tipos'
import { useEstado } from '../estado'
import { NoEncontrado } from './NoEncontrado'

const ESTADOS: Record<Minuta['estado'], { nombre: string; color: string }> = {
  emitida: { nombre: 'Por cobrar', color: 'text-aviso' },
  cobrada: { nombre: 'Cobrada', color: 'text-ok' },
  anulada: { nombre: 'Anulada', color: 'text-gris' },
}
const Estado = ({ m }: { m: Minuta }) => <span className={`font-medium ${ESTADOS[m.estado].color}`}>{ESTADOS[m.estado].nombre}{m.cobradaEl && ` el ${fechaCorta(m.cobradaEl)}`}</span>

export function Economia() {
  const { expedientes } = useEstado()
  const economia = useEconomia()
  const [preparar, setPreparar] = useState<Expediente | null>(null)
  const { datos, fallo, textoFallo, cargar } = economia
  const r = datos && resumen(datos)
  const filas = datos ? expedientes.map((e) => ({ e, r: rentabilidad(datos, e.id) })).filter(({ r }) => r.minutos || r.facturado || r.gastos || r.porFacturar).sort((a, b) => b.r.porFacturar - a.r.porFacturar) : []
  const expedientesVistos = useTramo(filas, '')
  const minutasVistas = useTramo(datos?.minutas ?? [], '')

  return (
    <>
      <Cabecera titulo={datos && !datos.gestiona ? 'Mis horas' : 'Horas y minutas'} previo={<p>{datos && !datos.gestiona ? 'Solo lo que has anotado tú' : 'Cuentas por expediente'}</p>}>
        {r && (
          <dl className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {([['Pendiente de minuta, sin IVA', euros(r.porFacturar)], ...(datos.gestiona ? [['Emitido y por cobrar', euros(r.porCobrar)], ['Cobrado', euros(r.cobrado)]] : []), ['Tiempo anotado', mostrarDuracion(r.minutos)]] as [string, string][]).map(([n, v]) => (
              <div key={n} className="tarjeta flex flex-col-reverse justify-end px-4 py-3.5"><dt className="mt-1 text-[14px] text-gris">{n}</dt><dd className="font-serif text-[clamp(24px,2vw,30px)] leading-tight whitespace-nowrap text-marino">{v}</dd></div>
            ))}
          </dl>
        )}
      </Cabecera>
      <div className="contenedor mt-6 space-y-4">
        {!datos && (fallo ? <div role="alert"><p>{textoFallo}</p>{fallo !== 'sin_instalar' && <button type="button" className="boton mt-4" onClick={() => void cargar()}>Reintentar</button>}</div> : <p className="text-gris">Cargando…</p>)}
        {preparar && <EmitirMinuta expediente={preparar} economia={economia} alCerrar={() => setPreparar(null)} />}
        {datos && (
          <section className="tarjeta px-5 py-5 sm:px-6">
            <h2 className="text-[22px] leading-tight">Por expediente</h2>
            {datos.gestiona && <p className="mt-2 max-w-[75ch] text-gris">El resultado es lo emitido en minutas, sin IVA ni suplidos, menos los gastos propios anotados. No incluye sueldos ni gastos generales.</p>}
            {filas.length === 0 && <p className="mt-4">Todavía no hay horas ni gastos. Anótalos desde cada expediente.</p>}
            <ul className="mt-4">
              {expedientesVistos.visibles.map(({ e, r }) => (
                <li key={e.id} className="grid gap-x-8 gap-y-4 border-t border-trazo py-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,2fr)_150px] xl:items-center">
                  <div className="min-w-0"><h3 className="text-[20px] leading-tight wrap-anywhere"><Link to={`/expedientes/${e.id}#economia`} className="underline-offset-4 hover:underline">{e.titulo}</Link></h3><p className="mt-1 text-gris wrap-anywhere">{e.referencia}, {e.cliente.nombre}</p></div>
                  <dl className="flex flex-wrap gap-x-6 gap-y-3">
                    {([['Tiempo', mostrarDuracion(r.minutos)], ['Pendiente', euros(r.porFacturar)], ...(datos.gestiona ? [['Resultado', euros(r.resultado)], ['Por hora', r.porHora === null ? 'Sin minutas' : euros(r.porHora)]] : [])] as [string, string][]).map(([n, v]) => <div key={n} className="flex-[1_0_88px]"><dt className="text-[13px] text-gris">{n}</dt><dd className={`whitespace-nowrap ${v.startsWith('-') ? 'text-alerta' : ''}`}>{v}</dd></div>)}
                  </dl>
                  <div className="xl:text-right">{datos.gestiona && r.porFacturar > 0 && <button type="button" className="boton" aria-label={`Preparar minuta de ${e.referencia}`} onClick={() => setPreparar(e)}>Preparar minuta</button>}</div>
                </li>
              ))}
            </ul>
            {expedientesVistos.mas}
          </section>
        )}
        {datos?.gestiona && (
          <section className="tarjeta px-5 py-5 sm:px-6">
            <h2 className="text-[22px] leading-tight">Minutas</h2>
            {datos.minutas.length === 0 && <p className="mt-4">Todavía no se ha emitido ninguna.</p>}
            <ul className="mt-4">
              {minutasVistas.visibles.map((m) => (
                <li key={m.id} className="grid gap-x-8 gap-y-1 border-t border-trazo py-4 sm:grid-cols-[140px_minmax(0,1fr)_auto_minmax(120px,auto)] sm:items-center">
                  <Link className="enlace font-medium" to={`/economia/minutas/${m.id}`}>{m.numero}</Link>
                  <span className="min-w-0 wrap-anywhere">{m.cliente}<span className="block text-[14px] text-gris">{fechaCorta(m.fecha)}</span></span>
                  <Estado m={m} />
                  <span className={`whitespace-nowrap sm:text-right ${m.estado === 'anulada' ? 'text-gris line-through' : 'font-medium text-marino'}`}>{euros(m.total)}</span>
                </li>
              ))}
            </ul>
            {minutasVistas.mas}
          </section>
        )}
      </div>
    </>
  )
}

export function PantallaMinuta() {
  const { id } = useParams()
  const { expedientes } = useEstado()
  const { datos, fallo, textoFallo, aviso, ocupado, hacer } = useEconomia()
  if (!datos) return <p className="contenedor py-16 text-gris" role="status">{fallo ? textoFallo : 'Cargando…'}</p>
  const m = datos.minutas.find((x) => x.id === id)
  if (!m) return <NoEncontrado />
  const e = expedientes.find((x) => x.id === m.expediente)
  const cambiar = (nuevo: Minuta['estado']) => void hacer(() => cambiarMinuta(m.id, nuevo))

  return (
    <>
      <div className="print:hidden">
        <Cabecera titulo={`Minuta ${m.numero}`} previo={<Volver a="/economia">Horas y minutas</Volver>}>
          <p className="mt-1.5 text-gris">{ESTADOS[m.estado].nombre}{m.cobradaEl && ` el ${fechaCorta(m.cobradaEl)}`}{m.autor && `. Emitida por ${m.autor}`}</p>
          <div className="mt-6 flex flex-wrap gap-2">
            <button type="button" className="boton" onClick={() => window.print()}><Icono nombre="imprimir" />Imprimir o guardar en PDF</button>
            {m.estado === 'emitida' && <button type="button" className="boton" disabled={ocupado} onClick={() => cambiar('cobrada')}>Marcar como cobrada</button>}
            {m.estado === 'cobrada' && <button type="button" className="boton" disabled={ocupado} onClick={() => cambiar('emitida')}>Volver a por cobrar</button>}
            {m.estado === 'emitida' && <button type="button" className="boton" disabled={ocupado} onClick={() => { if (confirm('¿Anular la minuta? Es definitivo. Sus horas y suplidos vuelven a quedar pendientes.')) cambiar('anulada') }}>Anular</button>}
          </div>
          {aviso && <p role="alert" className="mt-4 font-medium">{aviso}</p>}
        </Cabecera>
      </div>
      <article className="contenedor informe mt-8 print:mt-0">
        <div className="tarjeta max-w-[820px] p-5 sm:p-8 print:max-w-none print:border-0 print:p-0">
          <p className="font-medium text-aviso">Proforma sin valor de factura{m.estado === 'anulada' && '. ANULADA'}</p>
          <div className="mt-4 flex flex-wrap justify-between gap-6">
            <div><p className="font-serif text-[26px] leading-tight text-marino">{DESPACHO.nombre}</p><p className="text-gris">Despacho ficticio</p></div>
            <div className="sm:text-right"><p className="font-medium text-marino">{m.numero}</p><p>{fechaEscrita(m.fecha)}</p></div>
          </div>
          <div className="mt-8 border-t border-marino/30 pt-4 wrap-anywhere">
            <p className="font-medium text-marino">{m.cliente}</p>
            <p>{m.nif ? `NIF ${m.nif}` : 'NIF sin registrar'}</p>
            {e && <p className="text-gris">Expediente <Link className="enlace print:no-underline" to={`/expedientes/${e.id}`}>{e.referencia}</Link>, {e.titulo}</p>}
          </div>
          <ul className="my-8 border-t border-marino/30">
            {m.lineas.map((l, i) => (
              <li key={i} className="flex break-inside-avoid flex-wrap justify-between gap-x-6 border-b border-linea py-2.5">
                <span className="min-w-0 flex-1 basis-[200px] wrap-anywhere">{l.concepto}<span className="block text-[14px] text-gris">{fechaCorta(l.fecha)}, {l.tipo === 'suplido' ? 'suplido' : `${mostrarDuracion(l.minutos ?? 0)} a ${euros(l.precio ?? 0)} la hora`}</span></span>
                <span className="ml-auto shrink-0">{euros(l.importe)}</span>
              </li>
            ))}
          </ul>
          <Totales {...m} />
          <p className="mt-10 text-[13px] text-gris">Preparada con LexFlow, un prototipo con datos ficticios. No es una factura: no cumple los requisitos legales de facturación.</p>
        </div>
      </article>
    </>
  )
}
