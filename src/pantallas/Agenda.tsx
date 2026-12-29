import { useState } from 'react'
import { Link } from 'react-router'
import { useBusqueda } from '../componentes/Buscador'
import { Cabecera } from '../componentes/Cabecera'
import { COLOR_PLAZO } from '../componentes/colorPlazo'
import { CumplirVencimiento } from '../componentes/CumplirVencimiento'
import { GoogleCalendar } from '../componentes/GoogleCalendar'
import { HOY } from '../datos/demo'
import { GOOGLE_ACTIVO } from '../datos/google'
import { crearCalendario } from '../dominio/calendario'
import { proximasCitas } from '../dominio/cita'
import { agruparAgenda, construirAgenda, type EntradaAgenda } from '../dominio/agenda'
import { asuntoDe } from '../dominio/consulta'
import { fechaConDia, fechaLarga } from '../dominio/formato'
import { estadoPlazo, esUrgente, textoPlazo } from '../dominio/plazos'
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
  const { expedientes, consultas, alternarTarea } = useEstado()
  const { parametros, cambiar } = useBusqueda()
  const [ultima, setUltima] = useState<EntradaAgenda | null>(null)
  const ver = parametros.get('ver') ?? ''
  const responsable = parametros.get('responsable') ?? ''
  const todo = construirAgenda(expedientes)
  const responsables = [...new Set([...todo.map((x) => x.expediente.responsable), ...(responsable ? [responsable] : [])])].sort((a, b) => a.localeCompare(b, 'es'))
  const visibles = todo.filter((x) => (!ver || x.tipo === ver) && (!responsable || x.expediente.responsable === responsable))
  // Una consulta aún no tiene responsable: con ese filtro no se enseñan.
  const citas = (!ver || ver === 'cita') && !responsable ? proximasCitas(consultas, HOY) : []
  const grupos = agruparAgenda(visibles, HOY)
  // Solo se anuncia cuando ya está guardada.
  const hecha = ultima && expedientes.find((e) => e.id === ultima.expediente.id)?.tareas.some((t) => t.id === ultima.id && t.hecha)

  return (
    <>
      <Cabecera titulo="Agenda" previo={<p className="first-letter:uppercase">{fechaLarga(HOY)}</p>}>
        <p className="mt-5 text-[17px]">Vencimientos y tareas de los expedientes abiertos, y citas confirmadas</p>
      </Cabecera>
      <div className="contenedor mt-10">
        <div className="flex flex-wrap gap-4">
          <div>
            <label htmlFor="ver" className="mb-1.5 block font-medium text-marino">Ver</label>
            <select id="ver" className="campo" value={ver} onChange={(ev) => cambiar('ver', ev.target.value)}>
              <option value="">Todo</option>
              <option value="vencimiento">Vencimientos</option>
              <option value="tarea">Tareas</option>
              <option value="cita">Citas</option>
            </select>
          </div>
          <div className="min-w-0">
            <label htmlFor="responsable" className="mb-1.5 block font-medium text-marino">Responsable</label>
            <select id="responsable" className="campo" value={responsable} onChange={(ev) => cambiar('responsable', ev.target.value)}>
              <option value="">Todo el equipo</option>
              {responsables.map((r) => <option key={r}>{r}</option>)}
            </select>
          </div>
        </div>
        {visibles.length > 0 && (
          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
            <button type="button" className="boton" onClick={() => descargar(visibles)}>Descargar para mi calendario ({visibles.length})</button>
            <p className="max-w-[62ch] text-[14px] text-gris">Un archivo para Google Calendar, Outlook o Apple, sin la ficha del cliente. Es una copia de hoy: si algo cambia aquí, descárgalo otra vez.</p>
          </div>
        )}
        {GOOGLE_ACTIVO && <GoogleCalendar expedientes={expedientes} />}
        <div role="status" className="mt-6 min-h-10">
          {hecha && (
            <p className="flex flex-wrap items-center gap-x-3">
              <span className="text-ok">Tarea hecha: {ultima.texto}</span>
              <button type="button" className="boton boton-discreto" onClick={() => { alternarTarea(ultima.expediente.id, ultima.id); setUltima(null) }}>Deshacer</button>
            </p>
          )}
          {visibles.length + citas.length === 0 && <p>{todo.length ? 'No hay nada con estos filtros.' : 'No hay vencimientos, tareas ni citas.'}</p>}
        </div>
        <div className="mt-2 space-y-12">
          {citas.length > 0 && (
            <section className="border-t border-marino/30 pt-5">
              <h2 className="text-[24px] leading-tight">Citas de consultas nuevas</h2>
              <ul className="mt-3">
                {citas.map(({ consulta: c, cita }) => (
                  <li key={c.id} className="grid items-start gap-x-8 gap-y-2 border-b border-linea py-4 md:grid-cols-[170px_minmax(0,1fr)_auto]">
                    <p><time dateTime={`${cita.fecha}T${cita.hora}`}>{fechaConDia(cita.fecha)}</time><span className="block font-medium text-marino">{cita.hora}</span></p>
                    <div className="min-w-0 wrap-anywhere"><p className="font-medium text-marino">{c.nombre}</p><p className="text-gris">{asuntoDe(c.asunto).titulo}</p></div>
                    <Link to={`/consultas/${c.id}`} className="boton justify-self-start">Leer resumen</Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {grupos.map((g) => (
            <section key={g.nombre} className="border-t border-marino/30 pt-5">
              <h2 className={`text-[24px] leading-tight ${esUrgente(estadoPlazo(g.entradas[0]!.fecha, HOY)) ? 'text-alerta' : ''}`}>{g.nombre}</h2>
              <ul className="mt-3">
                {g.entradas.map((x) => (
                  <li key={x.tipo + x.id} className={`grid items-start gap-x-8 gap-y-2 border-b border-linea py-4 md:grid-cols-[170px_minmax(0,1fr)_150px_150px] ${esUrgente(estadoPlazo(x.fecha, HOY)) ? 'fila-urgente' : ''}`}>
                    <p><time dateTime={x.fecha}>{fechaConDia(x.fecha)}</time><span className={`block text-[14px] font-medium ${COLOR_PLAZO[estadoPlazo(x.fecha, HOY)]}`}>{textoPlazo(x.fecha, HOY)}</span><span className="block text-[14px] text-gris">{x.tipo === 'tarea' ? 'Tarea' : 'Vencimiento'}</span></p>
                    <div className="min-w-0 wrap-anywhere">
                      <p className="font-medium text-marino">{x.texto}</p>
                      <p className="text-gris"><Link to={`/expedientes/${x.expediente.id}`} className="enlace">{x.expediente.titulo}</Link>, {x.expediente.referencia}, {x.expediente.cliente.nombre}</p>
                    </div>
                    <p className="text-gris">{x.expediente.responsable}</p>
                    {x.tipo === 'vencimiento' ? <CumplirVencimiento expediente={x.expediente} clase="justify-self-start md:justify-self-end" /> : (
                      <button type="button" className="boton justify-self-start md:justify-self-end" aria-label={`Marcar como hecha: ${x.texto}`} onClick={() => { setUltima(x); alternarTarea(x.expediente.id, x.id) }}>Marcar hecha</button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </>
  )
}
