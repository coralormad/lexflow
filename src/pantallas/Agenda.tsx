import { Link } from 'react-router'
import { useBusqueda } from '../componentes/Buscador'
import { Cabecera } from '../componentes/Cabecera'
import { FilaAgenda } from '../componentes/FilaAgenda'
import { GoogleCalendar } from '../componentes/GoogleCalendar'
import { Icono } from '../componentes/Icono'
import { useCrear } from '../componentes/Nuevo'
import { Quincena } from '../componentes/Quincena'
import { Segmentos } from '../componentes/Segmentos'
import { HOY } from '../datos/demo'
import { GOOGLE_ACTIVO } from '../datos/google'
import { crearCalendario } from '../dominio/calendario'
import { proximasCitas } from '../dominio/cita'
import { agruparAgenda, construirAgenda, type EntradaAgenda } from '../dominio/agenda'
import { asuntoDe } from '../dominio/consulta'
import { fechaConDia, fechaLarga } from '../dominio/formato'
import { calendario } from '../dominio/panel'
import { estadoPlazo, esUrgente } from '../dominio/plazos'
import { useEstado } from '../estado'

function descargar(entradas: EntradaAgenda[]) {
  const url = URL.createObjectURL(new Blob([crearCalendario(entradas, new Date())], { type: 'text/calendar;charset=utf-8' }))
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = 'agenda-lexflow.ics'
  enlace.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

export function Agenda() {
  const { expedientes, consultas } = useEstado()
  const { parametros, cambiar } = useBusqueda()
  const crear = useCrear()
  const ver = parametros.get('ver') ?? ''
  const responsable = parametros.get('responsable') ?? ''
  const dia = parametros.get('dia') ?? ''
  const todo = construirAgenda(expedientes)
  const responsables = [...new Set([...todo.map((x) => x.expediente.responsable), ...(responsable ? [responsable] : [])])].sort((a, b) => a.localeCompare(b, 'es'))
  const delEquipo = todo.filter((x) => !responsable || x.expediente.responsable === responsable)
  // Una consulta aún no tiene responsable: con ese filtro no se enseñan.
  const citasEquipo = responsable ? [] : proximasCitas(consultas, HOY)
  const delTipo = delEquipo.filter((x) => !ver || x.tipo === ver)
  const citasTipo = !ver || ver === 'cita' ? citasEquipo : []
  const visibles = delTipo.filter((x) => !dia || x.fecha === dia)
  const citas = citasTipo.filter((c) => !dia || c.cita.fecha === dia)
  const grupos = agruparAgenda(visibles, HOY)
  const dias = calendario([...delTipo.map((x) => x.fecha), ...citasTipo.map((c) => c.cita.fecha)], HOY)
  // El día se cambia sin perder los otros filtros.
  const enlaceDia = (fecha: string | null) => {
    const p = new URLSearchParams(parametros)
    if (fecha) p.set('dia', fecha)
    else p.delete('dia')
    return `/agenda${p.size ? `?${p}` : ''}`
  }

  return (
    <>
      <Cabecera titulo="Agenda" previo={<p className="first-letter:uppercase">{fechaLarga(HOY)}</p>} acciones={<button type="button" className="boton boton-lleno" onClick={() => crear('tarea')}><Icono nombre="mas" />Nueva tarea</button>} />
      <div className="contenedor mt-5">
        <div className="flex flex-wrap items-center gap-3">
          <Segmentos etiqueta="Ver" valor={ver} alCambiar={(v) => cambiar('ver', v)} opciones={[
            { valor: '', nombre: 'Todo', cuenta: delEquipo.length + citasEquipo.length },
            { valor: 'vencimiento', nombre: 'Vencimientos', cuenta: delEquipo.filter((x) => x.tipo === 'vencimiento').length },
            { valor: 'tarea', nombre: 'Tareas', cuenta: delEquipo.filter((x) => x.tipo === 'tarea').length },
            { valor: 'cita', nombre: 'Citas', cuenta: citasEquipo.length },
          ]} />
          {responsables.length > 1 && (
            <label className="min-w-0"><span className="sr-only">Responsable</span>
              <select className="campo max-w-[260px]" value={responsable} onChange={(ev) => cambiar('responsable', ev.target.value)}>
                <option value="">Todo el equipo</option>
                {responsables.map((r) => <option key={r}>{r}</option>)}
              </select>
            </label>
          )}
        </div>

        <div className="mt-5 grid items-start gap-x-6 gap-y-6 xl:grid-cols-[minmax(0,1fr)_340px] xl:grid-rows-[auto_1fr]">
          <div className="min-w-0 space-y-7 xl:row-span-2">
            <div role="status" className="empty:hidden">
              {dia && <p className="flex flex-wrap items-center gap-x-2"><span className="font-medium text-marino first-letter:uppercase">{/^\d{4}-\d{2}-\d{2}$/.test(dia) ? fechaLarga(dia) : 'Día no válido'}</span><button type="button" className="boton boton-discreto" onClick={() => cambiar('dia', '')}>Ver todos los días</button></p>}
              {visibles.length + citas.length === 0 && <p className="tarjeta p-6">{todo.length + citasEquipo.length ? (dia ? 'Nada para este día.' : 'No hay nada con estos filtros.') : 'No hay vencimientos, tareas ni citas.'}</p>}
            </div>
            {citas.length > 0 && (
              <section>
                <h2 className="text-[22px] leading-tight">Citas de consultas nuevas</h2>
                <ul className="tarjeta mt-3">
                  {citas.map(({ consulta: c, cita }) => (
                    <li key={c.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-trazo px-5 py-4 first:border-t-0">
                      <p className="min-w-[130px]"><span className="block text-[20px] leading-tight font-medium text-marino">{cita.hora}</span><time dateTime={`${cita.fecha}T${cita.hora}`} className="text-[14px] text-gris">{fechaConDia(cita.fecha)}</time></p>
                      <div className="min-w-0 flex-1 basis-[200px] wrap-anywhere"><p className="font-medium text-marino">{c.nombre}</p><p className="text-[14px] text-gris">{asuntoDe(c.asunto).titulo}</p></div>
                      <Link to={`/consultas/${c.id}`} className="boton">Leer resumen</Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {grupos.map((g) => (
              <section key={g.nombre}>
                <h2 className={`flex items-baseline gap-2.5 text-[22px] leading-tight ${esUrgente(estadoPlazo(g.entradas[0]!.fecha, HOY)) ? 'text-alerta' : ''}`}>{g.nombre}<span className="font-sans text-[14px] text-gris">{g.entradas.length}</span></h2>
                <ul className="tarjeta mt-3">
                  {g.entradas.map((x) => <FilaAgenda key={x.tipo + x.expediente.id + x.id} entrada={x} />)}
                </ul>
              </section>
            ))}
          </div>

          <section aria-labelledby="titulo-dias" className="tarjeta order-first min-w-0 px-5 py-4 xl:order-none">
            <h2 id="titulo-dias" className="mb-3 text-[20px] leading-tight">Esta semana y la próxima</h2>
            <Quincena dias={dias} elegido={dia} enlace={enlaceDia} />
          </section>
          {/* Una sola vez: GoogleCalendar sincroniza por su cuenta y dos copias duplicarían eventos. */}
          {(visibles.length > 0 || GOOGLE_ACTIVO) && (
            <div className="tarjeta min-w-0 space-y-4 px-5 py-4">
              {visibles.length > 0 && (
                <section>
                  <h2 className="text-[20px] leading-tight">Llevar a mi calendario</h2>
                  <p className="mt-1 mb-3 text-[14px] text-gris">Un archivo para Google Calendar, Outlook o Apple, sin la ficha del cliente. Es una copia de hoy: si algo cambia aquí, descárgalo otra vez.</p>
                  <button type="button" className="boton" onClick={() => descargar(visibles)}>Descargar ({visibles.length})</button>
                </section>
              )}
              {GOOGLE_ACTIVO && <GoogleCalendar expedientes={expedientes} />}
            </div>
          )}
        </div>
      </div>
    </>
  )
}
