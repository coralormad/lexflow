import { Link, useNavigate, useParams } from 'react-router'
import { AvisoConflicto } from '../componentes/AvisoConflicto'
import { Cabecera } from '../componentes/Cabecera'
import { CitaConsulta, ESTADO_CITA } from '../componentes/CitaConsulta'
import { Etiqueta } from '../componentes/Etiqueta'
import { Flecha } from '../componentes/Flecha'
import { ResumenConsulta } from '../componentes/ResumenConsulta'
import { Volver } from '../componentes/Volver'
import { HOY } from '../datos/demo'
import { textoCita } from '../dominio/cita'
import { fechaCorta } from '../dominio/formato'
import { hace } from '../dominio/panel'
import { resumir } from '../dominio/consulta'
import { anotarConflictos, buscarConflictos } from '../dominio/conflictos'
import { clienteDeConsulta } from '../dominio/gestion'
import { useEstado } from '../estado'
import { NoEncontrado } from './NoEncontrado'

const TONO_CITA = { pedida: 'ambar', confirmada: 'verde', rechazada: 'neutro' } as const

export function Consultas() {
  const { consultas } = useEstado()
  const n = consultas.length
  const orden = consultas
    .map((c) => ({ c, r: resumir(c) }))
    .sort((a, b) => b.r.urgencias.length - a.r.urgencias.length)

  return (
    <>
      <Cabecera titulo={n === 0 ? 'No hay consultas nuevas' : n === 1 ? 'Una consulta por atender' : `${n} consultas por atender`} previo={<p>Recibidas desde la web</p>} />
      <div className="contenedor mt-5">
        {n === 0 && <p className="tarjeta p-6">Cuando alguien cuente su caso en la web, aparecerá aquí con su resumen.</p>}
        <ul className="grid gap-3 xl:grid-cols-2">
          {orden.map(({ c, r }) => (
            <li key={c.id} className="tarjeta fila flex flex-col overflow-hidden p-5 sm:p-6">
              <h2 className="text-[22px] leading-tight wrap-anywhere"><Link to={`/consultas/${c.id}`} className="enlace-fila">{r.titulo} <Flecha /></Link></h2>
              <p className="mt-1 text-gris wrap-anywhere">{c.nombre}, <time dateTime={c.fecha} title={fechaCorta(c.fecha)}>{hace(c.fecha, HOY)}</time></p>
              {r.urgencias.map((u) => <p key={u} className="mt-3 font-medium text-alerta">{u}</p>)}
              <p className="mt-3 line-clamp-3 max-w-[75ch] wrap-anywhere">«{r.relato}»</p>
              <p className="mt-auto flex flex-wrap gap-1.5 pt-4">
                {r.persona && <Etiqueta>Pide que le atienda una persona</Etiqueta>}
                {c.cita && <Etiqueta tono={TONO_CITA[c.cita.estado]}>{ESTADO_CITA[c.cita.estado].nombre}: {textoCita(c.cita)}</Etiqueta>}
                <Etiqueta>Dice tener {r.tiene.length} de {r.tiene.length + r.faltan.length} documentos</Etiqueta>
              </p>
            </li>
          ))}
        </ul>
      </div>
    </>
  )
}

export function PantallaConsulta() {
  const { id } = useParams()
  const { clientes, consultas, expedientes, abrirConsulta, descartarConsulta } = useEstado()
  const navegar = useNavigate()
  const c = consultas.find((x) => x.id === id)
  if (!c) return <NoEncontrado />
  const r = resumir(c)
  const { cliente, existia } = clienteDeConsulta(c, clientes)
  const invitada = Boolean(c.cita?.invitada)
  const porRetirar = invitada && c.cita?.estado === 'rechazada'
  const porResponder = c.cita?.estado === 'pedida' || porRetirar
  const conflictos = buscarConflictos(cliente, '', clientes, expedientes)

  return (
    <>
      <Cabecera titulo={r.titulo} previo={<Volver a="/consultas">Consultas</Volver>}>
        <p className="mt-1.5 text-gris wrap-anywhere">{c.nombre}, {c.email}</p>
      </Cabecera>
      <div className="contenedor mt-6 grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="tarjeta min-w-0 p-5 sm:p-7"><ResumenConsulta resumen={r} /></div>
        <aside className="order-first xl:order-none">
          <div className={c.cita ? '' : 'xl:sticky xl:top-[76px]'}>
          {c.cita && <CitaConsulta consulta={c} cita={c.cita} />}
          <div className="tarjeta p-6">
            <h2 className="text-[24px] leading-tight">¿Acepta el asunto?</h2>
            <p className="mt-3">Al abrir el expediente se crean la ficha, la lista de documentos y un borrador para pedirlos. No se envía nada.</p>
            <p className="mt-3 wrap-anywhere">{existia ? <>Se vinculará a la ficha de <Link to={`/clientes/${cliente.id}`} className="enlace">{cliente.nombre}</Link>, que usa el mismo correo. Comprueba que es la misma persona.</> : 'También se creará su ficha de cliente.'}</p>
            {conflictos.length > 0 && <div className="-mx-2 mt-4"><AvisoConflicto conflictos={conflictos} /></div>}
            {porResponder && <p className="mt-3 font-medium text-aviso">{porRetirar ? 'Retira antes la invitación de la cita.' : 'Responde antes a la cita que pide.'}</p>}
            <button type="button" className={`boton mt-5 w-full ${porResponder ? '' : 'boton-lleno'}`} disabled={porResponder} onClick={async () => { const nuevo = await abrirConsulta(c.id, conflictos.length ? anotarConflictos(conflictos) : undefined); if (nuevo) navegar(`/expedientes/${nuevo}`) }}>Abrir expediente</button>
            <button type="button" className="boton mt-2 w-full" disabled={invitada} onClick={async () => { if (await descartarConsulta(c.id)) navegar('/consultas') }}>Archivar sin abrir</button>
            {c.cita?.estado === 'confirmada' && <p className="mt-4 text-[13px] text-gris">Al abrirlo, la cita pasa a ser una tarea del expediente. {invitada ? 'Para archivar, cancela antes la cita: el cliente tiene la invitación.' : 'Al archivar, su hora queda libre: avisa antes al cliente.'}</p>}
            <p className="mt-4 text-[13px] text-gris">Resumen ordenado con las respuestas del cliente. Nadie ha comprobado todavía los hechos.</p>
          </div>
          </div>
        </aside>
      </div>
    </>
  )
}
