import { useEffect, useRef, useState } from 'react'
import { conectado, conectar, desconectar, enviarTareas, ErrorGoogle, prepararGoogle, type MotivoGoogle } from '../datos/google'
import { eventosDeTareas } from '../dominio/google'
import type { Expediente } from '../dominio/tipos'

const FALLOS: Record<MotivoGoogle, string> = {
  cancelado: 'No se ha conectado: se ha cerrado la ventana o no se ha dado el permiso.',
  ventana: 'El navegador ha bloqueado la ventana de Google. Permite las ventanas emergentes de esta web y vuelve a pulsar.',
  permiso: 'Falta el permiso del calendario. Vuelve a conectar y marca su casilla.',
  caducado: 'La conexión con Google ha caducado. Vuelve a conectar para seguir sincronizando.',
  limite: 'Google pide esperar un poco. Lo ya enviado se conserva: vuelve a sincronizar en unos minutos.',
  tarde: 'La conexión no ha respondido a tiempo. Vuelve a pulsar «Sincronizar ahora»; si se repite, recarga la página y conecta otra vez.',
  otro: 'No se ha podido sincronizar con Google. Comprueba la conexión y vuelve a intentarlo.',
}

type Fase = 'inicio' | 'explicacion' | 'trabajando' | 'conectado'

/** En un solo sentido, de LexFlow a Google. Con la Agenda abierta y mientras dura la conexión, cada cambio de tareas se envía solo. */
export function GoogleCalendar({ expedientes }: { expedientes: Expediente[] }) {
  const [fase, setFase] = useState<Fase>(() => (conectado() ? 'conectado' : 'inicio'))
  const [listo, setListo] = useState(false)
  const [mensaje, setMensaje] = useState('')
  const [error, setError] = useState('')
  const eventos = eventosDeTareas(expedientes)
  const firma = JSON.stringify(eventos)
  const enviada = useRef('')
  const turno = useRef(0)
  const n = eventos.length

  const fallar = (e: unknown) => {
    setMensaje('')
    setError(FALLOS[e instanceof ErrorGoogle ? e.motivo : 'otro'])
    setFase(conectado() ? 'conectado' : 'explicacion')
  }

  const enviar = async () => {
    const mio = ++turno.current
    enviada.current = firma
    setError('')
    setMensaje('Sincronizando…')
    setFase('trabajando')
    try {
      const { nuevas, cambiadas, quitadas } = await enviarTareas(eventos)
      if (mio !== turno.current) return
      const cambios = [nuevas && `añadidas ${nuevas}`, cambiadas && `actualizadas ${cambiadas}`, quitadas && `quitadas ${quitadas}`].filter(Boolean).join(', ')
      setMensaje(`Calendario «LexFlow: tareas» al día${cambios ? `: ${cambios}` : ''}.`)
      setFase('conectado')
    } catch (e) {
      if (mio === turno.current) fallar(e)
    }
  }

  // Al volver a la Agenda o cambiar una tarea con la conexión abierta. Tras un fallo no insiste solo.
  useEffect(() => {
    if (conectado() && enviada.current !== firma) void enviar()
    // oxlint-disable-next-line react/exhaustive-deps -- `enviar` cambia en cada dibujo; solo cuenta el contenido
  }, [firma])

  const explicar = async () => {
    setFase('explicacion')
    setError('')
    try {
      await prepararGoogle()
      setListo(true)
    } catch (e) {
      fallar(e)
    }
  }

  const entrar = async () => {
    setError('')
    if (!listo) return explicar()
    try {
      await conectar()
      await enviar()
    } catch (e) {
      fallar(e)
    }
  }

  const salir = async () => {
    turno.current++
    setFase('inicio')
    setMensaje('')
    setError('')
    setMensaje(
      (await desconectar())
        ? 'Desconectado. El calendario «LexFlow: tareas» sigue en tu cuenta: puedes borrarlo en Google.'
        : 'Desconectado aquí, pero Google no ha confirmado la retirada del permiso. Puedes quitarlo en myaccount.google.com/connections.',
    )
  }

  return (
    <section aria-labelledby="titulo-calendario" className="mt-6 max-w-[760px] rounded-bloque bg-crema p-6">
      {/* No puede llamarse «google»: el navegador crearía window.google con este título y taparía la biblioteca. */}
      <h2 id="titulo-calendario" className="text-[22px] leading-tight">Tareas en Google Calendar</h2>
      {(fase === 'inicio' || fase === 'explicacion') && (
        <p className="mt-2">Lleva las tareas pendientes de todo el equipo a un calendario propio, «LexFlow: tareas». Al marcarlas como hechas, desaparecen de él.</p>
      )}
      {fase === 'inicio' && <button type="button" className="boton mt-4" onClick={explicar}>Conectar con Google Calendar</button>}
      {fase === 'explicacion' && (
        <>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-[15px]">
            <li>Se envían a Google el título de la tarea, su fecha, la referencia del expediente y el responsable. El nombre del cliente no se añade, pero saldrá si está escrito en el título.</li>
            <li>LexFlow no puede ver tus otros calendarios.</li>
            <li>Los cambios se envían solos con la Agenda abierta. La conexión dura en torno a una hora; después hay que volver a conectar. Lo que cambies en Google no vuelve a LexFlow.</li>
          </ul>
          <button type="button" className="boton boton-lleno mt-4" autoFocus onClick={entrar}>Continuar con Google</button>
        </>
      )}
      {(fase === 'conectado' || fase === 'trabajando') && (
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" className="boton" disabled={fase === 'trabajando'} onClick={() => (conectado() ? enviar() : fallar(new ErrorGoogle('caducado')))}>Sincronizar ahora ({n})</button>
          <button type="button" className="boton boton-discreto" disabled={fase === 'trabajando'} onClick={salir}>Desconectar</button>
        </div>
      )}
      <p role="status" className={mensaje ? 'mt-3 text-[15px]' : ''}>{mensaje}</p>
      <p role="alert" className={error ? 'mt-3 text-alerta' : ''}>{error}</p>
    </section>
  )
}
