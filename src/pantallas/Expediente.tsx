import { useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { Anotar } from '../componentes/Anotar'
import { AvisoConflicto } from '../componentes/AvisoConflicto'
import { AbrirArchivo } from '../componentes/AbrirArchivo'
import { BotonAccion } from '../componentes/BotonAccion'
import { Cabecera } from '../componentes/Cabecera'
import { COLOR_PLAZO } from '../componentes/colorPlazo'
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
import { calcularSenales, siguienteActuacion } from '../dominio/radar'
import { estadoPlazo, textoPlazo, urgentes } from '../dominio/plazos'
import type { Novedad } from '../dominio/novedades'
import type { CampoFicha } from '../dominio/tipos'
import { useEstado } from '../estado'
import { NoEncontrado } from './NoEncontrado'

const CAMPOS: CampoFicha[] = ['cuantia', 'contrario', 'organo', 'procurador']

const Seccion = ({ id, titulo, accion, children }: { id?: string; titulo: string; accion?: ReactNode; children: ReactNode }) => (
  <section id={id} className="seccion scroll-mt-20 border-t border-marino/30 pt-5">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-[24px] leading-tight">{titulo}</h2>
      {accion}
    </div>
    {children}
  </section>
)

export function PantallaExpediente() {
  const { id } = useParams()
  const { clientes, expedientes, anadir, alternarRequerido, alternarTarea } = useEstado()
  const [subir, setSubir] = useState(false)
  const [redactar, setRedactar] = useState(false)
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
    { destino: '#ficha', nombre: 'Ficha', pendientes: 0 },
    ...(!cerrado || e.requeridos.length ? [{ destino: '#documentacion', nombre: 'Documentación necesaria', pendientes: faltan }] : []),
    ...(!cerrado || e.tareas.length ? [{ destino: '#tareas', nombre: 'Tareas', pendientes: porHacer }] : []),
  ]
  const enRojo = urgentes(e, HOY)
  const primera = enRojo[0]
  const yaEstaAqui = accion?.tipo === 'enlace' && accion.destino === `/expedientes/${e.id}`

  return (
    <>
      <Cabecera titulo={e.titulo} alerta={enRojo.length > 0} previo={<Link to={cerrado ? '/expedientes?estado=cerrado' : '/radar'} className="enlace text-crema">{cerrado ? 'Volver a Expedientes' : 'Volver al Radar'}</Link>}>
        <p className="mt-5 text-[17px] wrap-anywhere">{e.referencia}, <Link to={`/clientes/${e.cliente.id}`} className="enlace text-crema">{e.cliente.nombre}</Link></p>
        {primera && <p className="mt-4 line-clamp-3 max-w-[75ch] text-[17px] font-semibold wrap-anywhere">{textoPlazo(primera.fecha, HOY)}: {primera.texto}</p>}
        {enRojo.length > 1 && <p className="mt-1">Y {enRojo.length - 1} más para hoy o con la fecha pasada</p>}
        <div className="mt-6 flex flex-wrap gap-2">
          <Contactar expediente={e} clase="boton-crema" />
          <Link to={`/expedientes/${e.id}/informe`} className="boton boton-crema">Informe para imprimir</Link>
        </div>
      </Cabecera>

      <nav aria-label="En este expediente" className="indice">
        <ul className="contenedor flex gap-x-7 overflow-x-auto">
          {indice.map((s) => (
            <li key={s.destino} className="shrink-0">
              <a href={s.destino} className="enlace-seccion block py-3 font-medium text-marino">{s.nombre}{!cerrado && s.pendientes > 0 && <span className="font-normal text-aviso">, {s.pendientes} {s.pendientes === 1 ? 'pendiente' : 'pendientes'}</span>}</a>
            </li>
          ))}
        </ul>
      </nav>

      {anotar && <Anotar key={anotar} tipo={anotar} expediente={e} alCerrar={() => setAnotar(null)} />}
      <div className="contenedor mt-10 grid gap-x-14 gap-y-12 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-12">
          {conflictos.length > 0 && (
            <AvisoConflicto conflictos={conflictos}>
              <button type="button" className="boton mt-3" onClick={() => void anadir(e.id, { tipo: 'actuacion', clase: 'Nota', texto: anotarConflictos(conflictos), fecha: HOY })}>Lo he comprobado</button>
            </AvisoConflicto>
          )}
          <section className="bg-papel p-6 sm:p-8">
            <h2 className="mb-5 text-[28px] leading-tight">{cerrado ? 'Expediente cerrado' : senales.length ? 'Qué frena este expediente' : 'Este expediente está al día'}</h2>
            {senales.length ? <ListaSenales senales={senales} /> : <p>{cerrado ? 'Ya no aparece en el Radar. Puedes reabrirlo desde Editar.' : 'No hay vencimientos cercanos, tareas atrasadas ni documentos pendientes.'}</p>}
            {accion && (
              <div className="mt-7">
                <h3 className="font-sans text-[13px] text-gris">Siguiente actuación</h3>
                <p className="mt-1 mb-3 font-medium text-marino">{accion.recomendacion}</p>
                {!yaEstaAqui && <BotonAccion accion={accion} expediente={e} principal />}
              </div>
            )}
          </section>

          <Seccion titulo="Pregunta sobre este expediente"><Preguntar key={e.id} expediente={e} />{!cerrado && <PonerAlDia key={`al-dia-${e.id}`} expediente={e} />}</Seccion>

          <Seccion id="documentos" titulo="Documentos" accion={<span className="flex flex-wrap gap-2"><button type="button" className="boton" onClick={() => setRedactar(true)}>Redactar</button><button type="button" className="boton" onClick={() => setSubir(true)}>Subir archivo</button></span>}>
            {redactar && <Redactar expediente={e} alCerrar={() => setRedactar(false)} />}
            {subir && <SubirDocumento expediente={e} alCerrar={() => setSubir(false)} />}
            {e.documentos.length === 0 && <p>Todavía no hay documentos en este expediente.</p>}
            <ul>
              {e.documentos.map((d) => {
                const pendientes = d.extracciones.filter((x) => x.estado === 'pendiente').length
                return (
                  <li key={d.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-linea py-3">
                    <span className="min-w-0 wrap-anywhere">
                      {d.paginas.length > 0 ? <Link className="enlace font-medium" to={`/expedientes/${e.id}/documentos/${d.id}`}>{d.titulo}</Link> : <span className="font-medium">{d.titulo}</span>}
                      <span className="block text-gris">{d.tipo}, {fechaCorta(d.fecha)}{d.tamano !== null && `, ${mostrarTamano(d.tamano)}`}</span>
                    </span>
                    <span className="flex flex-wrap items-center gap-x-4 gap-y-2">
                      {(d.paginas.length > 0 || !d.ruta) && <span className={pendientes ? 'font-medium text-aviso' : 'text-gris'}>
                        {d.paginas.length === 0 ? 'Ejemplo, sin archivo' : pendientes ? `${pendientes} ${pendientes === 1 ? 'dato' : 'datos'} por revisar` : d.extracciones.length ? 'Revisado' : 'Leído, sin datos'}
                      </span>}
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

          <Seccion id="cronologia" titulo="Cronología" accion={<button type="button" className="boton" onClick={() => setAnotar('actuacion')}>Anotar</button>}>
            <ol>
              {e.actuaciones.map((a) => (
                <li key={a.id} className="grid gap-x-6 border-b border-linea py-3 sm:grid-cols-[120px_1fr]">
                  <time dateTime={a.fecha} className="text-gris">{fechaCorta(a.fecha)}</time>
                  <span className="min-w-0 whitespace-pre-line wrap-anywhere">{a.texto}{autores[a.id] && <span className="block text-[14px] text-gris">{autores[a.id]}</span>}</span>
                </li>
              ))}
            </ol>
          </Seccion>

          <Seccion id="economia" titulo="Horas y gastos"><HorasYGastos key={e.id} expediente={e} /></Seccion>
        </div>

        <div className="space-y-12">
          <Seccion id="ficha" titulo="Ficha" accion={<Link to={`/expedientes/${e.id}/editar`} className="boton">Editar</Link>}>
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
          {(!cerrado || e.requeridos.length > 0) && (
            <Seccion id="documentacion" titulo="Documentación necesaria" accion={!cerrado && <button type="button" className="boton" onClick={() => setAnotar('documento')}>Añadir<span className="sr-only"> documento necesario</span></button>}>
              {e.requeridos.length === 0 && <p className="text-gris">No falta ningún documento.</p>}
              <ul>
                {e.requeridos.map((r) => (
                  <li key={r.id} className="border-b border-linea py-3">
                    {r.nombre}
                    <span className={`block text-[14px] ${r.recibido ? 'text-ok' : 'text-aviso'}`}>
                      {r.recibido ? 'Recibido' : r.solicitadoEl ? `Solicitado el ${fechaCorta(r.solicitadoEl)}` : 'Sin solicitar'}
                    </span>
                    {!cerrado && (
                      <button type="button" className={`boton mt-2 ${r.recibido ? 'boton-discreto -ml-2.5' : ''}`} aria-label={`${r.recibido ? 'Volver a pendiente' : 'Marcar como recibido'}: ${r.nombre}`} onClick={() => alternarRequerido(e.id, r.id)}>
                        {r.recibido ? 'Volver a pendiente' : 'Marcar como recibido'}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </Seccion>
          )}
          {(!cerrado || e.tareas.length > 0) && (
            <Seccion id="tareas" titulo="Tareas" accion={!cerrado && <button type="button" className="boton" onClick={() => setAnotar('tarea')}>Nueva tarea</button>}>
              {e.tareas.length === 0 && <p className="text-gris">No hay tareas.</p>}
              <ul>
                {e.tareas.map((t) => (
                  <li key={t.id} className="border-b border-linea py-3">
                    {t.titulo}
                    <span className={`block text-[14px] ${COLOR_PLAZO[cerrado && !t.hecha ? 'en_plazo' : estadoPlazo(t.vence, HOY, t.hecha)]}`}>
                      {t.hecha ? 'Hecha' : `Para el ${fechaCorta(t.vence)}`}{!t.hecha && !cerrado && `. ${textoPlazo(t.vence, HOY)}`}
                    </span>
                    <button type="button" className={`boton mt-2 ${t.hecha ? 'boton-discreto -ml-2.5' : ''}`} aria-label={`${t.hecha ? 'Volver a pendiente' : 'Marcar como hecha'}: ${t.titulo}`} onClick={() => alternarTarea(e.id, t.id)}>
                      {t.hecha ? 'Volver a pendiente' : 'Marcar como hecha'}
                    </button>
                  </li>
                ))}
              </ul>
            </Seccion>
          )}
        </div>
      </div>
    </>
  )
}
