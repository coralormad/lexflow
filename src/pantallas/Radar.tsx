import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { BotonAccion } from '../componentes/BotonAccion'
import { useBusqueda, useTramo } from '../componentes/Buscador'
import { CabeceraBloque } from '../componentes/Cabecera'
import { Cifra } from '../componentes/Cifra'
import { Etiqueta } from '../componentes/Etiqueta'
import { FilaAgenda } from '../componentes/FilaAgenda'
import { Flecha } from '../componentes/Flecha'
import { Icono, type NombreIcono } from '../componentes/Icono'
import { ListaSenales } from '../componentes/ListaSenales'
import { useCrear } from '../componentes/Nuevo'
import { Barra, Progreso } from '../componentes/Progreso'
import { Quincena } from '../componentes/Quincena'
import { Segmentos } from '../componentes/Segmentos'
import { HOY } from '../datos/demo'
import { construirAgenda } from '../dominio/agenda'
import { proximasCitas } from '../dominio/cita'
import { resumir } from '../dominio/consulta'
import { fechaCorta, fechaLarga } from '../dominio/formato'
import { atrasadas, avance, calendario, hace, resumenPanel, ultimosMovimientos, type Avance } from '../dominio/panel'
import { construirRadar, type EntradaRadar, type TipoSenal } from '../dominio/radar'
import { useEstado } from '../estado'

const MOTIVOS: { tipo: TipoSenal; nombre: string }[] = [
  { tipo: 'vencimiento', nombre: 'Vencen' },
  { tipo: 'contradiccion', nombre: 'Contradicciones' },
  { tipo: 'documentacion', nombre: 'Documentación' },
  { tipo: 'tarea', nombre: 'Tareas' },
  { tipo: 'inactividad', nombre: 'Sin actividad' },
]
const NUMEROS = ['', 'Un', 'Dos', 'Tres', 'Cuatro', 'Cinco', 'Seis', 'Siete', 'Ocho', 'Nueve']
const cuantos = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`
const enumerar = (partes: string[]) => (partes.length > 1 ? `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}` : partes.join(''))

export function Radar() {
  const { clientes, consultas, expedientes } = useEstado()
  const crear = useCrear()
  // El motivo vive en la dirección: al volver de un expediente, la lista sigue filtrada.
  const { parametros, cambiar } = useBusqueda()
  const filtro = MOTIVOS.find((m) => m.tipo === parametros.get('motivo'))?.tipo ?? null
  const radar = construirRadar(expedientes, HOY)
  const atencion = radar.filter((r) => r.senales.length > 0)
  const alDia = radar.filter((r) => r.senales.length === 0)
  const con = (tipo: TipoSenal) => atencion.filter((r) => r.senales.some((s) => s.tipo === tipo))
  const lista = filtro ? con(filtro) : atencion
  const { visibles, mas } = useTramo(lista, filtro ?? '')
  const n = atencion.length

  const agenda = construirAgenda(expedientes)
  const tarde = atrasadas(agenda, HOY)
  const citas = proximasCitas(consultas, HOY)
  const cifras = resumenPanel(expedientes, clientes, HOY)
  const vencen = con('vencimiento').length
  const partes = [
    tarde.length > 0 && cuantos(tarde.length, 'asunto atrasado', 'asuntos atrasados'),
    vencen > 0 && cuantos(vencen, 'vencimiento cercano', 'vencimientos cercanos'),
    consultas.length > 0 && cuantos(consultas.length, 'consulta por atender', 'consultas por atender'),
  ].filter((p) => p !== false)

  return (
    <>
      <CabeceraBloque
        titulo={n === 0 ? 'Todo está al día' : `${NUMEROS[n] ?? n} ${n === 1 ? 'expediente necesita' : 'expedientes necesitan'} tu atención`}
        previo={<p className="first-letter:uppercase">{fechaLarga(HOY)}</p>}
        lado={(
          <section aria-labelledby="titulo-quincena" className="self-end">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4">
              <h2 id="titulo-quincena" className="font-sans text-[15px] font-medium text-crema">Esta semana y la próxima</h2>
              <Link to="/agenda" className="enlace text-[14px] text-crema">Ver la Agenda</Link>
            </div>
            <Quincena dias={calendario([...agenda.map((x) => x.fecha), ...citas.map((c) => c.cita.fecha)], HOY)} enlace={(fecha) => `/agenda${fecha ? `?dia=${fecha}` : ''}`} />
          </section>
        )}
      >
        {partes.length > 0 && <p className="mt-4 max-w-[52ch] text-[17px] text-crema/90 first-letter:uppercase">{enumerar(partes)}.</p>}
      </CabeceraBloque>

      <div className="contenedor mt-4 space-y-8">
        <ul className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <Indicador icono="carpeta" nombre="Expedientes abiertos" valor={cifras.abiertos} destino="/expedientes" detalle={n ? `${n} por atender` : radar.length ? 'Todos al día' : 'Ninguno todavía'} avance={{ hechos: alDia.length, total: radar.length }} />
          <Indicador icono="personas" nombre="Clientes" valor={cifras.clientes} destino="/clientes" detalle={`${cifras.clientesActivos} con asunto abierto`} avance={{ hechos: cifras.clientesActivos, total: cifras.clientes }} />
          <Indicador icono="tarea" nombre="Tareas pendientes" valor={cifras.tareas.total - cifras.tareas.hechos} destino="/agenda?ver=tarea" urgente={cifras.atrasadas > 0} detalle={cifras.atrasadas ? cuantos(cifras.atrasadas, 'atrasada', 'atrasadas') : cifras.tareas.total ? `${cifras.tareas.hechos} de ${cifras.tareas.total} hechas` : 'Ninguna creada'} avance={cifras.tareas} />
          <Indicador icono="clip" nombre="Documentos por recibir" valor={cifras.documentos.total - cifras.documentos.hechos} destino="/radar?motivo=documentacion" detalle={cifras.sinSolicitar ? `${cifras.sinSolicitar} sin solicitar` : cifras.documentos.total ? `${cifras.documentos.hechos} de ${cifras.documentos.total} recibidos` : 'Ninguno pedido'} avance={cifras.documentos} />
        </ul>

        <div className="grid items-start gap-x-6 gap-y-8 xl:grid-cols-[minmax(0,1fr)_340px]">
          <section aria-labelledby="titulo-atencion" className="min-w-0">
            <h2 id="titulo-atencion" className="text-[24px] leading-tight">Por dónde empezar</h2>
            {n > 0 && (
              <div className="mt-3">
                <Segmentos etiqueta="Filtrar por motivo" valor={filtro ?? ''} alCambiar={(v) => cambiar('motivo', v)}
                  opciones={[{ valor: '', nombre: 'Todos', cuenta: n }, ...MOTIVOS.map((m) => ({ valor: m.tipo, nombre: m.nombre, cuenta: con(m.tipo).length })).filter((m) => m.cuenta > 0 || m.valor === filtro)]} />
              </div>
            )}
            <p role="status" className="sr-only">{filtro && `Mostrando ${lista.length} de ${n}`}</p>
            {lista.length === 0 && (
              <div className="tarjeta mt-4 p-6 sm:p-8">
                <p>{n === 0 ? (radar.length ? 'Ningún expediente tiene vencimientos cercanos, tareas atrasadas ni documentos pendientes.' : 'Todavía no hay expedientes abiertos.') : 'No queda ningún expediente con este motivo.'}</p>
                {radar.length === 0 && <Link to="/expedientes/nuevo" className="boton boton-lleno mt-4">Abrir el primero</Link>}
                {n > 0 && filtro && <button type="button" className="boton mt-4" onClick={() => cambiar('motivo', '')}>Ver todos</button>}
              </div>
            )}
            <ol className="mt-4 space-y-3">
              {visibles.map((r) => <Asunto key={r.expediente.id} entrada={r} primero={r === atencion[0]} />)}
            </ol>
            {mas}
            {!filtro && alDia.length > 0 && (
              <section className="mt-8">
                <h2 className="text-[20px] leading-tight">Al día</h2>
                <ul className="tarjeta mt-3">
                  {alDia.slice(0, 10).map(({ expediente: e }) => (
                    <li key={e.id} className="fila flex items-center gap-3 border-t border-trazo px-5 py-3.5 first:border-t-0">
                      <Icono nombre="hecho" className="text-ok" />
                      <p className="min-w-0 wrap-anywhere"><Link to={`/expedientes/${e.id}`} className="enlace-fila font-medium text-marino">{e.titulo} <Flecha /></Link><span className="block text-[14px] text-gris">{e.referencia}, {e.cliente.nombre}</span></p>
                    </li>
                  ))}
                </ul>
                {alDia.length > 10 && <p className="mt-3 text-gris">Y {alDia.length - 10} más en <Link to="/expedientes" className="enlace">Expedientes</Link></p>}
              </section>
            )}
          </section>

          <aside className="grid gap-4 md:grid-cols-2 xl:grid-cols-1" aria-label="Hoy en el despacho">
            <Panel titulo="Lo próximo" accion={<button type="button" className="boton boton-discreto -mr-2.5" onClick={() => crear('tarea')}><Icono nombre="mas" />Tarea</button>}>
              {agenda.length === 0 ? <p className="py-2 text-gris">No hay tareas ni vencimientos.</p> : <ul>{agenda.slice(0, 5).map((x) => <FilaAgenda key={x.tipo + x.expediente.id + x.id} entrada={x} compacta />)}</ul>}
              {agenda.length > 5 && <Link to="/agenda" className="enlace mt-2 inline-block py-1">Ver {agenda.length - 5} más</Link>}
            </Panel>
            {consultas.length > 0 && (
              <Panel titulo="Consultas nuevas">
                <ul>
                  {consultas.slice(0, 3).map((c) => {
                    const r = resumir(c)
                    return (
                      <li key={c.id} className="border-t border-trazo py-3 first:border-t-0 wrap-anywhere">
                        <Link to={`/consultas/${c.id}`} className="enlace line-clamp-2 font-medium">{c.nombre}</Link>
                        <p className="text-[14px] text-gris">{r.titulo}, {hace(c.fecha, HOY)}</p>
                        {(r.urgencias.length > 0 || c.cita?.estado === 'pedida') && <p className="mt-1.5 flex flex-wrap gap-1.5">{r.urgencias.length > 0 && <Etiqueta tono="rojo">Ver cuanto antes</Etiqueta>}{c.cita?.estado === 'pedida' && <Etiqueta tono="ambar">Pide cita</Etiqueta>}</p>}
                      </li>
                    )
                  })}
                </ul>
                {consultas.length > 3 && <Link to="/consultas" className="enlace mt-2 inline-block py-1">Ver las {consultas.length}</Link>}
              </Panel>
            )}
            <Panel titulo="Últimos movimientos">
              <ul>
                {ultimosMovimientos(expedientes, 5).map(({ actuacion: a, expediente: e }) => (
                  <li key={e.id + a.id} className="border-t border-trazo py-3 first:border-t-0 wrap-anywhere">
                    <p className="line-clamp-2">{a.texto}</p>
                    <p className="line-clamp-1 text-[14px] text-gris"><time dateTime={a.fecha} title={fechaCorta(a.fecha)}>{hace(a.fecha, HOY)}</time>, en <Link to={`/expedientes/${e.id}#cronologia`} className="enlace">{e.titulo}</Link></p>
                  </li>
                ))}
              </ul>
              {expedientes.length === 0 && <p className="py-2 text-gris">Todavía no hay novedades.</p>}
            </Panel>
          </aside>
        </div>
      </div>
    </>
  )
}

const Panel = ({ titulo, accion, children }: { titulo: string; accion?: ReactNode; children: ReactNode }) => (
  <section className="tarjeta min-w-0 px-5 py-4">
    <div className="mb-1 flex min-h-10 items-center justify-between gap-3"><h2 className="text-[20px] leading-tight">{titulo}</h2>{accion}</div>
    {children}
  </section>
)

function Indicador({ icono, nombre, valor, detalle, destino, avance: a, urgente = false }: { icono: NombreIcono; nombre: string; valor: number; detalle: string; destino: string; avance: Avance; urgente?: boolean }) {
  return (
    <li>
      <Link to={destino} className="tarjeta tarjeta-enlace flex h-full flex-col p-4 sm:p-5">
        <span className="flex items-start justify-between gap-2 text-[14px] leading-snug text-gris">{nombre}<Icono nombre={icono} className="text-marino/70" /></span>
        <span className="mt-auto flex flex-wrap items-baseline justify-between gap-x-3 pt-3">
          <span className="font-serif text-[36px] leading-none text-marino"><Cifra valor={valor} duracion={900} clave={`panel-${nombre}`} /></span>
          <span className={`text-[14px] ${urgente ? 'font-medium text-alerta' : 'text-gris'}`}>{detalle}</span>
        </span>
        <span className="mt-1.5 block"><Barra {...a} /></span>
      </Link>
    </li>
  )
}

function Asunto({ entrada: { expediente: e, senales, prioridad, accion }, primero }: { entrada: EntradaRadar; primero: boolean }) {
  const { documentos, tareas } = avance(e)
  return (
    <li className="tarjeta entra overflow-hidden">
      <div className="grid gap-x-8 gap-y-5 p-5 sm:p-6 md:grid-cols-[minmax(0,1fr)_170px]">
        <div className="min-w-0">
          <h3 className="text-[24px] leading-tight wrap-anywhere"><Link to={`/expedientes/${e.id}`} className="enlace-titulo">{e.titulo} <Flecha /></Link></h3>
          <p className="mt-1 mb-4 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-gris"><span className="min-w-0 wrap-anywhere">{e.referencia}, {e.cliente.nombre}</span><Etiqueta>{e.fase}</Etiqueta></p>
          <ListaSenales senales={senales} maximo={4} />
        </div>
        <div className="space-y-3 md:pt-1.5">
          <Progreso nombre="Documentos" avance={documentos} />
          <Progreso nombre="Tareas" avance={tareas} />
          <details className="text-[13px]">
            <summary className="w-fit cursor-pointer py-1 text-gris">Prioridad {prioridad}: ver cálculo</summary>
            <ul className="mt-1">
              {senales.map((s, i) => <li key={s.tipo + s.texto + i} className="flex justify-between gap-3 border-t border-trazo py-1.5"><span>{s.regla}</span><span>+{s.puntos}</span></li>)}
            </ul>
          </details>
        </div>
      </div>
      {accion && (
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-trazo bg-papel px-5 py-3.5 sm:px-6">
          <p className="min-w-0 flex-1 basis-[220px] wrap-anywhere"><span className="block text-[13px] text-gris">Siguiente actuación</span><span className="font-medium text-marino">{accion.recomendacion}</span></p>
          <BotonAccion accion={accion} expediente={e} principal={primero} />
        </div>
      )}
    </li>
  )
}
