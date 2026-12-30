import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { HOY } from '../datos/demo'
import { Fallo, ponerAlDia, PUESTA_ACTIVA, verPuesta, type MotivoFallo, type PuestaGuardada } from '../datos/servidor'
import { fechaCorta } from '../dominio/formato'
import type { Errores } from '../dominio/gestion'
import { leerNovedad, type FormularioNovedad } from '../dominio/novedades'
import { comprobarPuesta, type Confianza, type Frase, type Hecho, type TareaSugerida } from '../dominio/puesta'
import type { Expediente } from '../dominio/tipos'
import { useEstado } from '../estado'
import { Campo, enfocarError } from './Campo'

const FALLOS: Partial<Record<MotivoFallo, string>> = {
  sin_clave: 'La IA no está activada en este despacho.',
  limite: 'Se ha alcanzado el máximo de usos de la IA por hora. Inténtalo más tarde.',
  ia: 'La IA no ha respondido bien. El expediente no ha cambiado. Vuelve a intentarlo.',
}

const CONFIANZA: Record<Confianza, { texto: string; color: string }> = {
  comprobado: { texto: 'Cita comprobada', color: 'text-ok' },
  anotado: { texto: 'Según lo anotado', color: 'text-gris' },
  varias: { texto: 'Según varias fuentes', color: 'text-gris' },
  // Solo en tareas y contradicciones: si casi todo avisara, nadie haría caso del aviso.
  deduccion: { texto: 'Sugerencia, compruébala', color: 'text-aviso' },
}

const cuando = (iso: string) => new Date(iso).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const recortado = (t: string) => (t.length > 160 ? `${t.slice(0, 160).trimEnd()}…` : t)
const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`

/** Resume el expediente. Lo que se enseña ha pasado antes por `comprobarPuesta`; nada se añade sin pulsar. */
export function PonerAlDia({ expediente: e }: { expediente: Expediente }) {
  const [guardada, setGuardada] = useState<PuestaGuardada | null>(null)
  const [consultado, setConsultado] = useState(false)
  const [pidiendo, setPidiendo] = useState(false)
  const [fallo, setFallo] = useState('')
  const visible = useRef(true)
  const turno = useRef(0)

  const consultar = async () => {
    const mio = ++turno.current
    const r = await verPuesta(e.id)
    // Una consulta anterior puede llegar después: solo vale la última.
    if (visible.current && mio === turno.current) setGuardada(r)
  }

  useEffect(() => {
    visible.current = true
    return () => { visible.current = false }
  }, [])

  // Cada cambio del expediente puede dejar antiguo el resumen.
  useEffect(() => {
    if (!PUESTA_ACTIVA) return
    consultar()
      .catch(() => { if (visible.current) setFallo('No se ha podido comprobar si hay un resumen guardado.') })
      .finally(() => { if (visible.current) setConsultado(true) })
  }, [e])

  if (!PUESTA_ACTIVA || !consultado) return null

  const pedir = async () => {
    if (pidiendo) return
    setPidiendo(true)
    setFallo('')
    try {
      await ponerAlDia(e.id)
      await consultar()
    } catch (error) {
      if (visible.current) setFallo((error instanceof Fallo && FALLOS[error.motivo]) || 'No se ha podido poner al día. El expediente no ha cambiado. Comprueba la conexión y vuelve a intentarlo.')
    }
    if (visible.current) setPidiendo(false)
  }

  const p = guardada && comprobarPuesta(e, guardada.resultado, HOY)
  const vacia = p && !p.resumen.length && !p.hechos.length && !p.contradicciones.length && !p.tareas.length
  // Mientras siga vigente no se ofrece repetirlo: costaría lo mismo y diría lo mismo.
  const ofrecer = !guardada?.vigente || vacia

  return (
    <div className="mt-8 border-t border-linea pt-6">
      <h3 className="text-[20px] leading-tight">Resumen con IA</h3>
      {!p && <p className="mt-1">Qué ha pasado, qué no cuadra entre los documentos y qué conviene hacer, con la fuente de cada frase.</p>}
      {guardada && (
        <p className="mt-1 text-[14px] text-gris">
          Pedido {guardada.autor && `por ${guardada.autor} `}el {cuando(guardada.fecha)}.
          {!guardada.vigente && <span className="font-medium text-aviso"> El expediente ha cambiado desde este resumen.</span>}
        </p>
      )}
      {ofrecer && (
        <button type="button" className={`boton mt-4 ${guardada ? '' : 'boton-lleno'}`} aria-disabled={pidiendo} onClick={() => void pedir()}>
          {pidiendo ? 'Leyendo el expediente…' : guardada ? 'Volver a pedirlo' : 'Poner al día con IA'}
        </button>
      )}
      <p role="status" className={pidiendo ? 'mt-3' : ''}>{pidiendo && 'Puede tardar un minuto. Mientras tanto puedes seguir trabajando.'}</p>
      {fallo && <p role="alert" className="mt-3 text-alerta">{fallo}</p>}

      {p && (
        <div className="entra mt-6 space-y-8 wrap-anywhere">
          {vacia && <p>{p.descartadas ? 'Ninguna propuesta ha pasado la comprobación. No hay nada que enseñar.' : 'La IA no ha encontrado nada que resumir.'}</p>}
          {p.contradicciones.length > 0 && (
            <Grupo titulo="No cuadra">
              {p.contradicciones.map((x) => <li key={x.texto} className="border-l-4 border-aviso bg-papel p-4"><p>{x.texto}</p><Fuentes frase={x} conCita /></li>)}
            </Grupo>
          )}
          {p.resumen.length > 0 && <Grupo titulo="En qué punto está">{p.resumen.map((x) => <li key={x.texto}><p>{x.texto}</p><Fuentes frase={x} /></li>)}</Grupo>}
          {p.hechos.length > 0 && <Grupo titulo="Hechos que no están en la cronología">{p.hechos.map((x) => <FilaHecho key={x.texto} expediente={e} hecho={x} />)}</Grupo>}
          {p.tareas.length > 0 && <Grupo titulo="Tareas sugeridas">{p.tareas.map((x) => <FilaTarea key={x.titulo} expediente={e} tarea={x} />)}</Grupo>}
          <div className="space-y-1 text-[14px] text-gris">
            {p.sinLeer.length > 0 && <p>Sin leer, no se han tenido en cuenta: {p.sinLeer.map((d) => d.titulo).join(', ')}.</p>}
            {p.omitidos.length > 0 && <p className="text-aviso">No cabían y se han quedado fuera: {p.omitidos.map((d) => d.titulo).join(', ')}.</p>}
            {p.anotacionesOmitidas > 0 && <p className="text-aviso">La cronología es muy larga: {plural(p.anotacionesOmitidas, 'anotación antigua se ha quedado', 'anotaciones antiguas se han quedado')} fuera.</p>}
            {p.descartadas > 0 && <p>{plural(p.descartadas, 'propuesta descartada', 'propuestas descartadas')}: su fuente no existe o no contiene el dato.</p>}
            <p>Que una cita exista no prueba que la frase la interprete bien: ábrela antes de fiarte.</p>
          </div>
        </div>
      )}
      <p className="mt-4 text-[14px] text-gris">Al pedirlo se envían a Claude, la IA de Anthropic, el texto de los documentos leídos, la ficha, la cronología con sus notas internas, las tareas y el nombre del cliente. No se envían los datos de contacto ni el NIF de su ficha, ni lo que contó en la web.</p>
    </div>
  )
}

const Grupo = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
  <section>
    <h4 className="font-sans font-semibold text-marino">{titulo}</h4>
    <ul className="mt-3 space-y-4">{children}</ul>
  </section>
)

function Fuentes({ frase, conCita }: { frase: Frase; conCita?: boolean }) {
  const { texto, color } = CONFIANZA[frase.confianza]
  return (
    <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[14px]">
      <span className={`font-medium ${color}`}>{texto}</span>
      {frase.fuentes.map((f) => {
        const nombre = conCita && f.cita ? `«${recortado(f.cita)}» (${f.texto})` : f.texto
        return f.destino.startsWith('#')
          ? <a key={f.destino + f.texto} href={f.destino} className="enlace">{nombre}</a>
          : <Link key={f.destino} to={f.destino} title={f.cita} className="enlace">{nombre}</Link>
      })}
    </p>
  )
}

function FilaHecho({ expediente: e, hecho: h }: { expediente: Expediente; hecho: Hecho }) {
  const { anadir } = useEstado()
  const [guardando, setGuardando] = useState(false)
  const estado = useRef<HTMLDivElement>(null)
  const guardar = async () => {
    if (guardando) return
    setGuardando(true)
    const hecho = await anadir(e.id, h.novedad)
    setGuardando(false)
    // El botón desaparece: el foco pasa al aviso para no perderse.
    if (hecho) estado.current?.focus()
  }
  return (
    <li>
      <p><time dateTime={h.fecha} className="font-medium text-marino">{fechaCorta(h.fecha)}</time>. {h.texto}</p>
      <Fuentes frase={h} />
      <div ref={estado} tabIndex={-1} role="status">{h.anadido && <p className="mt-2 font-medium text-ok">Añadido a la cronología</p>}</div>
      {!h.anadido && <button type="button" className="boton mt-2" aria-disabled={guardando} aria-label={`Añadir a la cronología: ${h.texto}`} onClick={() => void guardar()}>{guardando ? 'Añadiendo…' : 'Añadir a la cronología'}</button>}
    </li>
  )
}

/** La fecha empieza vacía: ni la IA ni LexFlow la proponen. */
function FilaTarea({ expediente: e, tarea: t }: { expediente: Expediente; tarea: TareaSugerida }) {
  const { anadir } = useEstado()
  const [abierta, setAbierta] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [creada, setCreada] = useState(false)
  const [errores, setErrores] = useState<Errores<FormularioNovedad>>({})
  const estado = useRef<HTMLDivElement>(null)
  const clave = t.titulo.replace(/[^\p{L}\d]+/gu, '-')
  const enviar = async (formulario: HTMLFormElement) => {
    if (guardando) return
    const datos = new FormData(formulario)
    const r = leerNovedad('tarea', { clase: '', resultado: '', seguimiento: '', detalle: String(datos.get(`detalle-${clave}`)), dia: String(datos.get(`dia-${clave}`)) }, e, HOY)
    setErrores(r.errores ?? {})
    if (r.errores) return enfocarError(formulario, Object.fromEntries(Object.keys(r.errores).map((c) => [`${c}-${clave}`, true])))
    setGuardando(true)
    const hecho = await anadir(e.id, r.valor)
    setGuardando(false)
    if (hecho) { setCreada(true); cerrar() }
  }
  const cerrar = () => { setAbierta(false); setErrores({}); estado.current?.focus() }
  const lista = creada || t.anadida
  return (
    <li>
      <p className="font-medium text-marino">{t.titulo}</p>
      <p>{t.texto}</p>
      <Fuentes frase={t} />
      <div ref={estado} tabIndex={-1} role="status">{lista && <p className="mt-2 font-medium text-ok">Está en las tareas</p>}</div>
      {!lista && !abierta && <button type="button" className="boton mt-2" aria-label={`Añadir a las tareas: ${t.titulo}`} onClick={() => setAbierta(true)}>Añadir a las tareas</button>}
      {!lista && abierta && (
        <form noValidate className="mt-3 max-w-[520px] space-y-4" onSubmit={(ev) => { ev.preventDefault(); void enviar(ev.currentTarget) }}>
          <Campo id={`detalle-${clave}`} etiqueta="Qué hay que hacer" maxLength={300} autoComplete="off" defaultValue={t.titulo} error={errores.detalle} />
          <Campo id={`dia-${clave}`} etiqueta="Para cuándo" type="date" min="2000-01-01" max="2100-12-31" error={errores.dia} autoFocus ayuda="Elígela tú: LexFlow no calcula plazos." />
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="boton boton-lleno" aria-disabled={guardando}>{guardando ? 'Creando…' : 'Crear tarea'}</button>
            <button type="button" className="boton boton-discreto" onClick={cerrar}>Cancelar</button>
          </div>
        </form>
      )}
    </li>
  )
}
