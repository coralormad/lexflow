import { useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { Anotar } from '../componentes/Anotar'
import { AvisoConflicto } from '../componentes/AvisoConflicto'
import { AbrirArchivo } from '../componentes/AbrirArchivo'
import { BotonAccion } from '../componentes/BotonAccion'
import { CabeceraBloque } from '../componentes/Cabecera'
import { Casilla } from '../componentes/Casilla'
import { COLOR_PLAZO } from '../componentes/colorPlazo'
import { Etiqueta, EtiquetaPlazo } from '../componentes/Etiqueta'
import { Icono, type NombreIcono } from '../componentes/Icono'
import { Barra } from '../componentes/Progreso'
import { Volver } from '../componentes/Volver'
import { Contactar } from '../componentes/Contactar'
import { CumplirVencimiento } from '../componentes/CumplirVencimiento'
import { FuenteDato } from '../componentes/FuenteDato'
import { HorasYGastos } from '../componentes/HorasYGastos'
import { Preguntar } from '../componentes/Preguntar'
import { Procedimiento } from '../componentes/Procedimiento'
import { useAutoria } from '../componentes/useEconomia'
import { PonerAlDia } from '../componentes/PonerAlDia'
import { Redactar } from '../componentes/Redactar'
import { LeerDocumento } from '../componentes/LeerDocumento'
import { ListaSenales } from '../componentes/ListaSenales'
import { SubirDocumento } from '../componentes/SubirDocumento'
import { HOY } from '../datos/demo'
import { LECTURA_ACTIVA } from '../datos/servidor'
import { mostrarTamano, sePuedeLeer } from '../dominio/archivos'
import { anotarConflictos, conflictosSinRevisar } from '../dominio/conflictos'
import { ETIQUETAS, fechaCorta, mostrarValor } from '../dominio/formato'
import { avance, hace } from '../dominio/panel'
import { calcularSenales, siguienteActuacion } from '../dominio/radar'
import { estadoPlazo, textoPlazo, urgentes } from '../dominio/plazos'
import { situacion } from '../dominio/situacion'
import type { Novedad } from '../dominio/novedades'
import type { CampoFicha } from '../dominio/tipos'
import { useEstado } from '../estado'
import { NoEncontrado } from './NoEncontrado'

const CAMPOS: CampoFicha[] = ['cuantia', 'contrario', 'organo', 'procurador']

/** Reconoce lo anotado por cómo empieza, igual que `situacion.ts`. */
const HITOS: [RegExp, NombreIcono][] = [
  [/^Llamada/, 'telefono'], [/^(Correo|Documentación solicitada)/, 'correo'], [/^(Reunión|Vista|Primera reunión)/, 'personas'], [/^(Tarea|Vencimiento cumplido)/, 'tarea'],
  [/^(Documento|Archivo|Notificación|Escrito)/, 'documento'], [/^(Expediente|Consulta)/, 'carpeta'], [/^Ficha/, 'editar'],
]
const iconoDe = (texto: string) => HITOS.find(([regla]) => regla.test(texto))?.[1] ?? 'nota'
const RECIENTES = 8

const Seccion = ({ id, titulo, accion, children }: { id?: string; titulo: string; accion?: ReactNode; children: ReactNode }) => (
  <section id={id} className="seccion tarjeta scroll-mt-[120px] px-5 py-5 sm:px-6">
    <div className="mb-3 flex min-h-10 flex-wrap items-center justify-between gap-3">
      <h2 className="min-w-0 flex-1 basis-[180px] text-[22px] leading-tight">{titulo}</h2>
      {accion}
    </div>
    {children}
  </section>
)

/** Lo esencial del asunto de un vistazo; cada dato lleva a su sección. */
const Resumen = ({ destino, nombre, children, detalle }: { destino: string; nombre: string; children: ReactNode; detalle: ReactNode }) => (
  <li><a href={destino} className="tarjeta tarjeta-enlace flex h-full flex-col px-4 py-3.5"><span className="text-[13px] text-gris">{nombre}</span><span className="mt-1 line-clamp-2 font-medium text-marino wrap-anywhere">{children}</span><span className="mt-auto pt-1.5 text-[14px] text-gris">{detalle}</span></a></li>
)

export function PantallaExpediente() {
  const { id } = useParams()
  const { clientes, expedientes, anadir, alternarRequerido, alternarTarea } = useEstado()
  const [subir, setSubir] = useState(false)
  const [redactar, setRedactar] = useState(false)
  const [entera, setEntera] = useState(false)
  const [anotar, setAnotar] = useState<Novedad['tipo'] | null>(null)
  const e = expedientes.find((x) => x.id === id)
  const autores = useAutoria(e?.id, e?.actuaciones.length ?? 0)
  if (!e) return <NoEncontrado />
  const conflictos = e.estado === 'abierto' ? conflictosSinRevisar(e, clientes, expedientes) : []

  const cerrado = e.estado === 'cerrado'
  const senales = cerrado ? [] : calcularSenales(e, HOY)
  const accion = cerrado ? null : siguienteActuacion(e, senales)
  const faltan = e.requeridos.filter((r) => !r.recibido).length
  const porHacer = e.tareas.filter((t) => !t.hecha).length
  const indice = [
    { destino: '#documentos', nombre: 'Documentos', pendientes: 0 },
    { destino: '#cronologia', nombre: 'Cronología', pendientes: 0 },
    { destino: '#economia', nombre: 'Horas y gastos', pendientes: 0 },
    ...(!cerrado || e.requeridos.length ? [{ destino: '#documentacion', nombre: 'Documentación necesaria', pendientes: faltan }] : []),
    ...(!cerrado || e.tareas.length ? [{ destino: '#tareas', nombre: 'Tareas', pendientes: porHacer }] : []),
    { destino: '#ficha', nombre: 'Ficha', pendientes: 0 },
  ]
  const enRojo = urgentes(e, HOY)
  const primera = enRojo[0]
  const { documentos: docs, tareas } = avance(e)
  const { ultima } = situacion(e)
  const cronologia = entera ? e.actuaciones : e.actuaciones.slice(0, RECIENTES)
  // Lo pendiente primero, por fecha; lo hecho, al final.
  const listaTareas = e.tareas.toSorted((a, b) => Number(a.hecha) - Number(b.hecha) || a.vence.localeCompare(b.vence))
  const yaEstaAqui = accion?.tipo === 'enlace' && accion.destino === `/expedientes/${e.id}`

  return (
    <>
      <CabeceraBloque titulo={e.titulo} alerta={enRojo.length > 0} previo={<Volver a={cerrado ? '/expedientes?estado=cerrado' : '/radar'}>{cerrado ? 'Expedientes' : 'Radar'}</Volver>}>
        <p className="mt-3 text-[17px] wrap-anywhere">{e.referencia}, <Link to={`/clientes/${e.cliente.id}`} className="enlace text-crema">{e.cliente.nombre}</Link></p>
        <p className="text-crema/85">{e.materia}, {e.fase.toLowerCase()}</p>
        {primera && <p className="mt-4 line-clamp-3 max-w-[75ch] text-[17px] font-semibold wrap-anywhere">{textoPlazo(primera.fecha, HOY)}: {primera.texto}</p>}
        {enRojo.length > 1 && <p className="mt-1">Y {enRojo.length - 1} más para hoy o con la fecha pasada</p>}
        <div className="mt-6 flex flex-wrap gap-2">
          <Contactar expediente={e} clase="boton-crema" />
          <button type="button" className="boton boton-crema" onClick={() => setAnotar('actuacion')}><Icono nombre="nota" />Anotar</button>
          <Link to={`/expedientes/${e.id}/informe`} className="boton boton-crema"><Icono nombre="imprimir" />Informe</Link>
        </div>
      </CabeceraBloque>

      <nav aria-label="En este expediente" className="indice">
        <ul className="contenedor-fijo flex gap-x-7 overflow-x-auto">
          {indice.map((s) => (
            <li key={s.destino} className="shrink-0">
              <a href={s.destino} className="enlace-seccion block py-3 font-medium text-marino">{s.nombre}{!cerrado && s.pendientes > 0 && <span className="font-normal text-aviso">, {s.pendientes} {s.pendientes === 1 ? 'pendiente' : 'pendientes'}</span>}</a>
            </li>
          ))}
        </ul>
      </nav>

      {anotar && <Anotar key={anotar} tipo={anotar} expediente={e} alCerrar={() => setAnotar(null)} />}
      <div className="contenedor mt-5">
        <ul className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <Resumen destino="#ficha" nombre="Próximo vencimiento" detalle={e.ficha.fechaLimite && !cerrado ? <EtiquetaPlazo fecha={e.ficha.fechaLimite} /> : 'Sin fecha'}>{e.ficha.fechaLimite ? e.asuntoVencimiento ?? fechaCorta(e.ficha.fechaLimite) : 'Sin registrar'}</Resumen>
          <Resumen destino={!cerrado || docs.total ? '#documentacion' : '#documentos'} nombre="Documentación" detalle={docs.total ? <Barra {...docs} /> : 'Nada pedido al cliente'}>{docs.total ? `${docs.hechos} de ${docs.total} recibidos` : 'Completa'}</Resumen>
          <Resumen destino={!cerrado || tareas.total ? '#tareas' : '#cronologia'} nombre="Tareas" detalle={tareas.total ? <Barra {...tareas} /> : 'Ninguna creada'}>{tareas.total ? `${tareas.hechos} de ${tareas.total} hechas` : 'Sin tareas'}</Resumen>
          <Resumen destino="#cronologia" nombre="Última novedad" detalle={ultima ? <span className="first-letter:uppercase inline-block">{hace(ultima.fecha, HOY)}</span> : 'Sin fecha'}>{ultima?.texto ?? 'Todavía no hay'}</Resumen>
        </ul>
      </div>

      <div className="contenedor mt-4 grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-4">
          {conflictos.length > 0 && (
            <AvisoConflicto conflictos={conflictos}>
              <button type="button" className="boton mt-3" onClick={() => void anadir(e.id, { tipo: 'actuacion', clase: 'Nota', texto: anotarConflictos(conflictos), fecha: HOY })}>Lo he comprobado</button>
            </AvisoConflicto>
          )}
          <section className="rounded-[14px] bg-crema p-5 sm:p-7">
            <h2 className="mb-4 text-[24px] leading-tight">{cerrado ? 'Expediente cerrado' : senales.length ? 'Qué frena este expediente' : 'Este expediente está al día'}</h2>
            {senales.length ? <ListaSenales senales={senales} /> : <p>{cerrado ? 'Ya no aparece en el Radar. Puedes reabrirlo desde Editar.' : 'No hay vencimientos cercanos, tareas atrasadas ni documentos pendientes.'}</p>}
            {accion && (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-marino/15 pt-4">
                <div className="min-w-0 flex-1 basis-[220px] wrap-anywhere">
                  <h3 className="font-sans text-[13px] text-gris">Siguiente actuación</h3>
                  <p className="font-medium text-marino">{accion.recomendacion}</p>
                </div>
                {!yaEstaAqui && <BotonAccion accion={accion} expediente={e} principal />}
              </div>
            )}
          </section>


          <Seccion id="documentos" titulo="Documentos" accion={<span className="flex flex-wrap gap-2"><button type="button" className="boton" onClick={() => setRedactar(true)}><Icono nombre="editar" />Redactar</button><button type="button" className="boton" onClick={() => setSubir(true)}><Icono nombre="subir" />Subir archivo</button></span>}>
            {redactar && <Redactar expediente={e} alCerrar={() => setRedactar(false)} />}
            {subir && <SubirDocumento expediente={e} alCerrar={() => setSubir(false)} />}
            {e.documentos.length === 0 && <p>Todavía no hay documentos en este expediente.</p>}
            <ul>
              {e.documentos.map((d) => {
                const pendientes = d.extracciones.filter((x) => x.estado === 'pendiente').length
                return (
                  <li key={d.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-trazo py-3.5 first:border-t-0">
                    <span className="flex min-w-0 flex-1 basis-[240px] gap-3"><Icono nombre="documento" className="mt-0.5 text-marino/70" /><span className="min-w-0 wrap-anywhere">
                      {d.paginas.length > 0 ? <Link className="enlace font-medium" to={`/expedientes/${e.id}/documentos/${d.id}`}>{d.titulo}</Link> : <span className="font-medium">{d.titulo}</span>}
                      <span className="block text-gris">{d.tipo}, {fechaCorta(d.fecha)}{d.tamano !== null && `, ${mostrarTamano(d.tamano)}`}</span>
                    </span></span>
                    <span className="flex flex-wrap items-center gap-x-4 gap-y-2">
                      {(d.paginas.length > 0 || !d.ruta) && <Etiqueta tono={pendientes ? 'ambar' : d.paginas.length > 0 && d.extracciones.length ? 'verde' : 'neutro'}>
                        {d.paginas.length === 0 ? 'Ejemplo, sin archivo' : pendientes ? `${pendientes} ${pendientes === 1 ? 'dato' : 'datos'} por revisar` : d.extracciones.length ? 'Revisado' : 'Leído, sin datos'}
                      </Etiqueta>}
                      {LECTURA_ACTIVA && sePuedeLeer(d) && <LeerDocumento expediente={e.id} documento={d} />}
                      <AbrirArchivo documento={d} />
                    </span>
                  </li>
                )
              })}
            </ul>
            {e.documentos.some(sePuedeLeer) && (
              <p className="mt-3 text-[14px] text-gris">
                {LECTURA_ACTIVA
                  ? 'Al leer un documento, su texto y el nombre del cliente se envían a Claude, la IA de Anthropic. Sus propuestas quedan pendientes de tu revisión.'
                  : 'La lectura con IA está desactivada en esta demostración. Puedes ver cómo funciona en la «Diligencia de ordenación» del expediente 2026/0012.'}
              </p>
            )}
          </Seccion>

          <Seccion id="cronologia" titulo="Cronología" accion={<button type="button" className="boton" onClick={() => setAnotar('actuacion')}><Icono nombre="mas" />Anotar</button>}>
            <ol className="mt-1">
              {cronologia.map((a) => (
                <li key={a.id} className="hito">
                  <span><Icono nombre={iconoDe(a.texto)} /></span>
                  <div className="min-w-0 pt-1"><p className="whitespace-pre-line wrap-anywhere">{a.texto}</p><time dateTime={a.fecha} className="text-[14px] text-gris">{fechaCorta(a.fecha)}, {hace(a.fecha, HOY)}</time>{autores[a.id] && <span className="text-[14px] text-gris">. {autores[a.id]}</span>}</div>
                </li>
              ))}
            </ol>
            {cronologia.length < e.actuaciones.length && <button type="button" className="boton" onClick={() => setEntera(true)}>Ver las {e.actuaciones.length - RECIENTES} anteriores</button>}
          </Seccion>

          <Seccion id="economia" titulo="Horas y gastos"><HorasYGastos key={e.id} expediente={e} /></Seccion>
          <Seccion titulo="Pregunta sobre este expediente"><Preguntar key={e.id} expediente={e} />{!cerrado && <PonerAlDia key={`al-dia-${e.id}`} expediente={e} />}</Seccion>
        </div>

        <div className="min-w-0 space-y-4">
          {(!cerrado || e.tareas.length > 0) && (
            <Seccion id="tareas" titulo="Tareas" accion={!cerrado && <button type="button" className="boton boton-icono" aria-label="Nueva tarea" title="Nueva tarea" onClick={() => setAnotar('tarea')}><Icono nombre="mas" /></button>}>
              {e.tareas.length === 0 && <p className="text-gris">No hay tareas.</p>}
              <ul>
                {listaTareas.map((t) => (
                  <li key={t.id} className="flex gap-3.5 border-t border-trazo py-3 first:border-t-0">
                    <Casilla hecha={t.hecha} etiqueta={`${t.hecha ? 'Volver a pendiente' : 'Marcar como hecha'}: ${t.titulo}`} alCambiar={() => alternarTarea(e.id, t.id)} />
                    <div className="min-w-0 wrap-anywhere">
                      <p className={t.hecha ? 'text-gris line-through decoration-1' : 'font-medium text-marino'}>{t.titulo}</p>
                      <p className={`text-[14px] ${COLOR_PLAZO[cerrado && !t.hecha ? 'en_plazo' : estadoPlazo(t.vence, HOY, t.hecha)]}`}>{t.hecha ? 'Hecha' : fechaCorta(t.vence)}{!t.hecha && !cerrado && `. ${textoPlazo(t.vence, HOY)}`}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </Seccion>
          )}
          {(!cerrado || e.requeridos.length > 0) && (
            <Seccion id="documentacion" titulo="Documentación necesaria" accion={!cerrado && <button type="button" className="boton boton-icono" aria-label="Añadir documento necesario" title="Añadir" onClick={() => setAnotar('documento')}><Icono nombre="mas" /></button>}>
              {e.requeridos.length === 0 && <p className="text-gris">No falta ningún documento.</p>}
              <ul>
                {e.requeridos.map((r) => (
                  <li key={r.id} className="flex gap-3.5 border-t border-trazo py-3 first:border-t-0">
                    {cerrado ? <Icono nombre={r.recibido ? 'hecho' : 'clip'} className="text-gris" /> : <Casilla hecha={r.recibido} titulo={r.recibido ? 'Volver a pendiente' : 'Marcar como recibido'} etiqueta={`${r.recibido ? 'Volver a pendiente' : 'Marcar como recibido'}: ${r.nombre}`} alCambiar={() => alternarRequerido(e.id, r.id)} />}
                    <div className="min-w-0 wrap-anywhere">
                      <p className={r.recibido ? '' : 'font-medium text-marino'}>{r.nombre}</p>
                      <p className={`text-[14px] ${r.recibido ? 'text-ok' : 'text-aviso'}`}>{r.recibido ? 'Recibido' : r.solicitadoEl ? `Solicitado el ${fechaCorta(r.solicitadoEl)}` : 'Sin solicitar'}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </Seccion>
          )}
          <Seccion id="ficha" titulo="Ficha" accion={<Link to={`/expedientes/${e.id}/editar`} className="boton"><Icono nombre="editar" />Editar</Link>}>
            <dl className="space-y-3">
              <div>
                <dt className="text-[13px] text-gris">Próximo vencimiento</dt>
                <dd>
                  {e.ficha.fechaLimite ? `${fechaCorta(e.ficha.fechaLimite)}${e.asuntoVencimiento ? `: ${e.asuntoVencimiento}` : ''}` : 'Sin registrar'}
                  {e.ficha.fechaLimite && !cerrado && <span className={`block text-[14px] ${COLOR_PLAZO[estadoPlazo(e.ficha.fechaLimite, HOY)]}`}>{textoPlazo(e.ficha.fechaLimite, HOY)}</span>}
                  <FuenteDato expediente={e} campo="fechaLimite" />
                  {e.ficha.fechaLimite && !cerrado && <CumplirVencimiento expediente={e} clase="mt-2" />}
                </dd>
              </div>
              {CAMPOS.map((c) => (
                <div key={c}>
                  <dt className="text-[13px] text-gris">{ETIQUETAS[c]}</dt>
                  <dd className="wrap-anywhere">{mostrarValor(c, e.ficha[c])}<FuenteDato expediente={e} campo={c} /></dd>
                </div>
              ))}
              <Procedimiento expediente={e} />
              <div>
                <dt className="text-[13px] text-gris">Materia y fase</dt>
                <dd>{e.materia}, {e.fase.toLowerCase()}</dd>
              </div>
              <div>
                <dt className="text-[13px] text-gris">Responsable</dt>
                <dd>{e.responsable}</dd>
              </div>
            </dl>
          </Seccion>
        </div>
      </div>
    </>
  )
}
