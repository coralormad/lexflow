import { useLayoutEffect, useState, type ReactNode } from 'react'
import { useParams } from 'react-router'
import { Cabecera } from '../componentes/Cabecera'
import { Icono } from '../componentes/Icono'
import { Volver } from '../componentes/Volver'
import { DESPACHO } from '../datos/despacho'
import { HOY } from '../datos/demo'
import { ETIQUETAS, fechaCorta, fechaEscrita, mostrarValor } from '../dominio/formato'
import { calcularSenales, siguienteActuacion } from '../dominio/radar'
import { esInterna, situacion } from '../dominio/situacion'
import type { CampoFicha } from '../dominio/tipos'
import { useEstado } from '../estado'
import { NoEncontrado } from './NoEncontrado'

const CAMPOS: CampoFicha[] = ['cuantia', 'contrario', 'organo', 'procurador']

const Parte = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
  <section className="mt-8 border-t border-marino/30 pt-4">
    <h2 className="break-after-avoid text-[22px] leading-tight">{titulo}</h2>
    <div className="mt-3">{children}</div>
  </section>
)

const Fila = ({ izquierda, children }: { izquierda: string; children: ReactNode }) => (
  <li className="grid break-inside-avoid gap-x-6 border-b border-linea py-2 sm:grid-cols-[130px_minmax(0,1fr)] print:grid-cols-[130px_minmax(0,1fr)]">
    <span className="text-gris">{izquierda}</span>
    <span className="min-w-0 whitespace-pre-line wrap-anywhere">{children}</span>
  </li>
)

export function Informe() {
  const { id } = useParams()
  const { expedientes } = useEstado()
  const [internas, setInternas] = useState(false)
  const e = expedientes.find((x) => x.id === id)
  const nombre = e && `Informe ${e.referencia.replace('/', '-')} ${e.titulo}`

  // El navegador propone el título de la página como nombre del PDF.
  useLayoutEffect(() => {
    if (!nombre) return
    const anterior = document.title
    document.title = nombre
    return () => {
      document.title = anterior
    }
  }, [nombre])

  if (!e) return <NoEncontrado />
  const cerrado = e.estado === 'cerrado'
  const { faltan, fechas } = situacion(e)
  const senales = cerrado ? [] : calcularSenales(e, HOY)
  const accion = cerrado ? null : siguienteActuacion(e, senales)
  const cronologia = e.actuaciones.filter((a) => internas || !esInterna(a))
  const ocultas = e.actuaciones.filter(esInterna).length

  return (
    <>
      <div className="print:hidden">
        <Cabecera titulo="Informe del expediente" previo={<Volver a={`/expedientes/${e.id}`}>{e.titulo}</Volver>} acciones={<button type="button" className="boton boton-lleno" onClick={() => window.print()}><Icono nombre="imprimir" />Imprimir o guardar en PDF</button>}>
          <p className="mt-1.5 max-w-[70ch] text-gris">Para una reunión o para pasar el asunto a un compañero. En la ventana de impresión puedes guardarlo como PDF.</p>
        </Cabecera>
        {ocultas > 0 && (
          <div className="contenedor mt-4">
            <label className="inline-flex min-h-10 items-center gap-3">
              <input type="checkbox" className="size-5 accent-marino" checked={internas} onChange={(ev) => setInternas(ev.target.checked)} />
              Incluir en la cronología las anotaciones internas ({ocultas})
            </label>
          </div>
        )}
      </div>

      <article className="contenedor informe mt-4 print:mt-0">
        <div className="tarjeta max-w-[900px] p-6 sm:p-12 print:max-w-none print:border-0 print:p-0">
          <p className="text-[14px] text-gris">{DESPACHO.nombre}. Informe interno del {fechaEscrita(HOY)}</p>
          <h1 className="mt-3 text-[34px] leading-tight wrap-anywhere">{e.titulo}</h1>
          <p className="mt-2 wrap-anywhere">{e.referencia}, {e.cliente.nombre}</p>

          <Parte titulo="Situación">
            {cerrado && <p>Expediente cerrado.</p>}
            {!cerrado && senales.length === 0 && <p>El expediente está al día.</p>}
            <ul className="space-y-2">{senales.map((s) => <li key={s.tipo + s.texto + s.evidencia} className="break-inside-avoid"><span className="font-medium text-marino">{s.texto}.</span> {s.evidencia}</li>)}</ul>
            {accion && <p className="mt-3"><span className="font-medium text-marino">Siguiente actuación:</span> {accion.recomendacion}</p>}
          </Parte>

          <Parte titulo="Ficha">
            <ul>
              <Fila izquierda="Materia y fase">{e.materia}, {e.fase.toLowerCase()}</Fila>
              <Fila izquierda="Responsable">{e.responsable}</Fila>
              {CAMPOS.map((c) => <Fila key={c} izquierda={ETIQUETAS[c]}>{mostrarValor(c, e.ficha[c])}</Fila>)}
            </ul>
          </Parte>

          {!cerrado && (
            <>
              <Parte titulo="Próximas fechas">
                {fechas.length === 0 && <p>Ninguna registrada.</p>}
                <ul>{fechas.map((f) => <Fila key={f.tipo + f.id} izquierda={fechaCorta(f.fecha)}>{f.tipo === 'tarea' ? 'Tarea' : 'Vencimiento'}: {f.texto}{f.fecha < HOY && ' (atrasado)'}</Fila>)}</ul>
              </Parte>
              <Parte titulo="Documentos que faltan">
                {faltan.length === 0 && <p>Ninguno.</p>}
                <ul>{faltan.map((r) => <Fila key={r.id} izquierda={r.solicitadoEl ? fechaCorta(r.solicitadoEl) : 'Sin solicitar'}>{r.nombre}{r.solicitadoEl && ', solicitado'}</Fila>)}</ul>
              </Parte>
            </>
          )}

          <Parte titulo="Documentos del expediente">
            {e.documentos.length === 0 && <p>Todavía no hay documentos.</p>}
            <ul>{e.documentos.map((d) => <Fila key={d.id} izquierda={fechaCorta(d.fecha)}>{d.titulo}, {d.tipo.toLowerCase()}</Fila>)}</ul>
          </Parte>

          <Parte titulo="Cronología">
            {cronologia.length === 0 && <p>Todavía no hay novedades.</p>}
            <ul>{cronologia.map((a) => <Fila key={a.id} izquierda={fechaCorta(a.fecha)}>{a.texto}</Fila>)}</ul>
          </Parte>

          <p className="mt-8 text-[13px] text-gris">Preparado con LexFlow a partir de los datos registrados. LexFlow no calcula plazos procesales. Prototipo con datos ficticios.</p>
        </div>
      </article>
    </>
  )
}
