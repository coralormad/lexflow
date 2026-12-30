import { Link, useNavigate, useParams } from 'react-router'
import { AvisoConflicto } from '../componentes/AvisoConflicto'
import { Cabecera } from '../componentes/Cabecera'
import { CitaConsulta, ESTADO_CITA } from '../componentes/CitaConsulta'
import { ResumenConsulta } from '../componentes/ResumenConsulta'
import { textoCita } from '../dominio/cita'
import { fechaCorta } from '../dominio/formato'
import { resumir } from '../dominio/consulta'
import { anotarConflictos, buscarConflictos } from '../dominio/conflictos'
import { clienteDeConsulta } from '../dominio/gestion'
import { useEstado } from '../estado'
import { NoEncontrado } from './NoEncontrado'

export function Consultas() {
  const { consultas } = useEstado()
  const n = consultas.length
  const orden = consultas
    .map((c) => ({ c, r: resumir(c) }))
    .sort((a, b) => b.r.urgencias.length - a.r.urgencias.length)

  return (
    <>
      <Cabecera titulo={n === 0 ? 'No hay consultas nuevas' : n === 1 ? 'Una consulta por atender' : `${n} consultas por atender`} previo={<p>Recibidas desde la web</p>} />
      <div className="contenedor mt-10 lg:mt-14">
        {n === 0 && <p>Cuando alguien cuente su caso en la web, aparecerá aquí con su resumen.</p>}
        <ul>
          {orden.map(({ c, r }) => (
            <li key={c.id} className="grid gap-x-10 gap-y-4 border-t border-marino/30 py-9 first:border-t-0 first:pt-0 md:grid-cols-[minmax(0,1fr)_auto]">
              <div className="min-w-0">
                <h2 className="text-[30px] leading-tight wrap-anywhere">{r.titulo}</h2>
                <p className="mt-1 text-gris wrap-anywhere">{c.nombre}, {fechaCorta(c.fecha)}</p>
                {r.urgencias.map((u) => <p key={u} className="mt-3 font-medium text-alerta">{u}</p>)}
                {r.persona && <p className="mt-3 font-medium text-marino">Pide que le atienda una persona</p>}
                {c.cita && <p className={`mt-3 font-medium ${ESTADO_CITA[c.cita.estado].color}`}>{ESTADO_CITA[c.cita.estado].nombre}: {textoCita(c.cita)}</p>}
                <p className="mt-3 line-clamp-2 max-w-[75ch] wrap-anywhere">«{r.relato}»</p>
                <p className="mt-3 text-gris">Dice tener {r.tiene.length} de {r.tiene.length + r.faltan.length} documentos</p>
              </div>
              <Link to={`/consultas/${c.id}`} className="boton self-start">Leer resumen</Link>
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
      <Cabecera titulo={r.titulo} previo={<Link to="/consultas" className="enlace text-crema">Volver a Consultas</Link>}>
        <p className="mt-5 text-[17px] wrap-anywhere">{c.nombre}, {c.email}</p>
      </Cabecera>
      <div className="contenedor mt-10 grid gap-x-14 gap-y-10 lg:mt-14 xl:grid-cols-[minmax(0,1fr)_320px]">
        <ResumenConsulta resumen={r} />
        <aside className="order-first xl:order-none">
          <div className={c.cita ? '' : 'xl:sticky xl:top-6'}>
          {c.cita && <CitaConsulta consulta={c} cita={c.cita} />}
          <div className="rounded-bloque bg-papel p-6">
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
