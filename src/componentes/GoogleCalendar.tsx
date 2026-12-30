import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { conectar, conexionGoogle, desconectar, enviarTareas, ErrorGoogle, prepararGoogle, type MotivoGoogle } from '../datos/google'
import { eventosDeTareas } from '../dominio/google'
import type { Expediente } from '../dominio/tipos'

/** Indefinido hasta que responde el servidor. */
export const useGoogle = () => useSyncExternalStore(conexionGoogle.escuchar, conexionGoogle.leer)

const FALLOS: Record<MotivoGoogle, string> = {
  cancelado: 'No se ha conectado: se ha cerrado la ventana o no se ha dado el permiso.',
  ventana: 'El navegador ha bloqueado la ventana de Google. Permite las ventanas emergentes de esta web y vuelve a pulsar.',
  permiso: 'Falta el permiso del calendario. Vuelve a conectar y marca su casilla.',
  caducado: 'La conexión con Google ha caducado. Vuelve a conectar para seguir sincronizando.',
  limite: 'Google pide esperar un poco. Lo ya enviado se conserva: vuelve a sincronizar en unos minutos.',
  tarde: 'La conexión no ha respondido a tiempo. Vuelve a pulsar «Sincronizar tareas»; si se repite, recarga la página y conecta otra vez.',
  repetir: 'Google pide confirmarlo otra vez. Pulsa de nuevo «Continuar con Google».',
  sin_conexion: 'La conexión con Google ya no está guardada. Vuelve a conectar.',
  sin_configurar: 'Falta configurar Google en el servidor. Los pasos están en el README.',
  perdida: 'Ese calendario ya no está en la cuenta conectada.',
  otro: 'No se ha podido sincronizar con Google. Comprueba la conexión y vuelve a intentarlo.',
}

type Fase = 'reposo' | 'explicacion' | 'trabajando'

/** En un solo sentido, de LexFlow a Google. Con la Agenda abierta, cada cambio de tareas se envía solo. */
export function GoogleCalendar({ expedientes }: { expedientes: Expediente[] }) {
  const conectado = useGoogle()
  const [fase, setFase] = useState<Fase>('reposo')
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
    setFase(conexionGoogle.leer() ? 'reposo' : 'explicacion')
    if (!listo) prepararGoogle().then(() => setListo(true), () => {})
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
      setFase('reposo')
    } catch (e) {
      if (mio === turno.current) fallar(e)
    }
  }

  // Al conectar, volver a la Agenda o cambiar una tarea. Tras un fallo no insiste solo.
  useEffect(() => {
    if (conectado && enviada.current !== firma) void enviar()
    // oxlint-disable-next-line react/exhaustive-deps -- `enviar` cambia en cada dibujo; solo cuenta el contenido
  }, [conectado, firma])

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
    enviada.current = ''
    setMensaje('Conectando con Google…')
    setFase('trabajando')
    try {
      await conectar()
    } catch (e) {
      fallar(e)
    }
  }

  const salir = async () => {
    turno.current++
    setFase('trabajando')
    setMensaje('')
    setError('')
    try {
      setMensaje(
        (await desconectar())
          ? 'Desconectado. Los calendarios de LexFlow y las invitaciones enviadas siguen en tu cuenta: puedes borrarlos en Google.'
          : 'Desconectado aquí, pero Google no ha confirmado la retirada del permiso. Puedes quitarlo en myaccount.google.com/connections.',
      )
      setFase('reposo')
    } catch (e) {
      fallar(e)
    }
  }

  return (
    <section aria-labelledby="titulo-calendario" className="border-t border-trazo pt-4 first:border-t-0 first:pt-0">
      {/* No puede llamarse «google»: el navegador crearía window.google con este título y taparía la biblioteca. */}
      <h2 id="titulo-calendario" className="text-[20px] leading-tight">Google Calendar</h2>
      {conectado === false && fase !== 'trabajando' && (
        <p className="mt-2">Lleva a tu calendario las tareas pendientes de todo el equipo y las citas que confirmes. El cliente recibe la invitación por correo.</p>
      )}
      {conectado === false && fase === 'reposo' && <button type="button" className="boton mt-4" onClick={explicar}>Conectar con Google Calendar</button>}
      {conectado === false && fase === 'explicacion' && (
        <>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-[15px]">
            <li>De las tareas se envían a Google el título, la fecha, la referencia del expediente y el responsable. El nombre del cliente no se añade, pero saldrá si está escrito en el título.</li>
            <li>De las citas confirmadas se envían la hora, el nombre y el correo del cliente, para que Google le invite. Nunca su caso.</li>
            <li>LexFlow no puede ver tus otros calendarios.</li>
            <li>La conexión se guarda cifrada en el servidor hasta que pulses «Desconectar», también si sales de LexFlow. Lo que cambies en Google no vuelve a LexFlow.</li>
          </ul>
          <button type="button" className="boton boton-lleno mt-4" autoFocus onClick={entrar}>Continuar con Google</button>
        </>
      )}
      {conectado && (
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" className="boton" disabled={fase === 'trabajando'} onClick={enviar}>Sincronizar tareas ({n})</button>
          <button type="button" className="boton boton-discreto" disabled={fase === 'trabajando'} onClick={salir}>Desconectar</button>
        </div>
      )}
      <p role="status" className={mensaje ? 'mt-3 text-[15px]' : ''}>{mensaje}</p>
      <p role="alert" className={error ? 'mt-3 text-alerta' : ''}>{error}</p>
    </section>
  )
}
