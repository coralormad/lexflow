import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { enviarConsulta, Fallo, huecosLibres, leerRelato, RECEPCION_ACTIVA } from '../datos/servidor'
import { agruparHuecos, textoCita, type Hueco } from '../dominio/cita'
import { anadir, ASUNTOS, asuntoDe, correoValido, hayPeligro, PIDE_PERSONA, resumir, urgentes } from '../dominio/consulta'
import { fechaLarga } from '../dominio/formato'
import { comprobarRecepcion, hayQueRepasar, paraAsunto, type Recepcion } from '../dominio/recepcion'
import type { TipoSenal } from '../dominio/senales'
import { Lechuza } from './Lechuza'
import { RepasoIA } from './RepasoIA'
import { ResumenConsulta } from './ResumenConsulta'

/** Materia con la que se pide abrir el asistente desde otra parte de la portada. */
export interface Pedido { asunto: string }

const VISTO = 'lexflow-asistente-visto'

function Peligro() {
  return (
    <p role="alert" className="rounded-[10px] bg-alerta p-4 text-white">
      Si hay peligro, no siga aquí. Llame al <a href="tel:112" className="font-semibold underline">112</a>. Por violencia de género, también puede llamar al <a href="tel:016" className="font-semibold underline">016</a>.
    </p>
  )
}

function Conversacion({ pedido, alCerrar }: { pedido: Pedido | null; alCerrar: () => void }) {
  const [idAsunto, setIdAsunto] = useState<string | null>(null)
  const [paso, setPaso] = useState(0)
  const [atras, setAtras] = useState(false)
  const [respuestas, setRespuestas] = useState<Record<string, string>>({})
  const [relato, setRelato] = useState('')
  const [tiene, setTiene] = useState<string[]>([])
  /** Nulo mientras se cargan. */
  const [huecos, setHuecos] = useState<Hueco[] | null>(null)
  const [dia, setDia] = useState('')
  const [hora, setHora] = useState('')
  const [nombre, setNombre] = useState('')
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [acepta, setAcepta] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [enviada, setEnviada] = useState(false)
  const [conIA, setConIA] = useState(false)
  /** Lo que propuso la IA y para qué relato. Sin ella, el guion no cambia. */
  const [leido, setLeido] = useState<{ relato: string; recepcion: Recepcion } | null>(null)
  const [pensando, setPensando] = useState(false)
  const [sinIA, setSinIA] = useState(false)
  const [extras, setExtras] = useState<Record<string, string>>({})
  const [quitadas, setQuitadas] = useState<TipoSenal[]>([])
  const [persona, setPersona] = useState(false)
  const lectura = useRef<AbortController | null>(null)
  const titulo = useRef<HTMLHeadingElement>(null)
  const cuerpo = useRef<HTMLDivElement>(null)

  const asunto = idAsunto ? asuntoDe(idAsunto) : null
  const n = asunto?.preguntas.length ?? 0
  const pregunta = asunto?.preguntas[paso]
  const recepcion = leido?.recepcion ?? null
  // Si la IA falla o no propone nada, este paso desaparece y el siguiente ocupa su sitio.
  const repaso = pensando || (recepcion !== null && asunto !== null && hayQueRepasar(recepcion, asunto.id))
  const finales = ['relato', ...(repaso ? ['repaso' as const] : []), 'documentos', 'cita', 'contacto', 'resumen'] as const
  const fase = !asunto ? 'asunto' : pregunta ? 'pregunta' : finales[paso - n]!
  const total = n + finales.length + 1
  const pasoDe = (f: (typeof finales)[number]) => n + finales.indexOf(f)
  const relatoFinal = persona && relato.trim().length < 15 ? `${relato.trim()} ${PIDE_PERSONA}`.trim() : relato
  const completas = anadir(respuestas, {
    extras: asunto && recepcion ? Object.fromEntries(paraAsunto(recepcion, asunto.id).preguntas.map((p) => [p, extras[p] ?? ''])) : {},
    senales: recepcion?.senales.filter((s) => !quitadas.includes(s.tipo)) ?? [],
    persona,
  })
  const dias = agruparHuecos(huecos ?? [])
  const cita = dia && hora ? { fecha: dia, hora } : null
  const actual = asunto ? paso + 2 : 1

  useEffect(() => {
    cuerpo.current?.scrollTo(0, 0)
    titulo.current?.focus({ preventScroll: true })
  }, [paso, idAsunto, enviada, pensando])

  useEffect(() => () => lectura.current?.abort(), [])

  // Cada vez que se llega al paso: las horas pueden haberse ocupado.
  useEffect(() => {
    if (fase !== 'cita') return
    let vigente = true
    setHuecos(null)
    huecosLibres().catch(() => []).then((h) => {
      if (!vigente) return
      setHuecos(h)
      if (!h.some((x) => x.fecha === dia)) setDia('')
      if (!h.some((x) => x.fecha === dia && x.hora === hora)) setHora('')
    })
    return () => { vigente = false }
    // oxlint-disable-next-line react/exhaustive-deps -- solo al entrar en el paso, no al elegir
  }, [fase])

  const ir = (siguiente: number) => {
    setError('')
    setAtras(siguiente < paso)
    setPaso(siguiente)
  }
  const olvidarIA = () => {
    lectura.current?.abort()
    lectura.current = null
    setPensando(false)
    setLeido(null)
    setSinIA(false)
  }
  const pedirIA = async () => {
    if (!asunto) return
    const control = new AbortController()
    lectura.current = control
    // Más que el servidor: si aun así no llega, se sigue sin ella.
    const espera = setTimeout(() => control.abort(), 25_000)
    setLeido(null)
    setExtras({})
    setQuitadas([])
    setSinIA(false)
    setPensando(true)
    try {
      const contestadas = resumir({ asunto: asunto.id, respuestas, relato, tiene: [] }).hechos
      const propuesta = await leerRelato({ asunto: asunto.id, respuestas: contestadas, relato: relato.trim() }, control.signal)
      if (lectura.current === control) setLeido({ relato: relato.trim(), recepcion: comprobarRecepcion(propuesta, relato) })
    } catch {
      if (lectura.current === control) setSinIA(true)
    } finally {
      clearTimeout(espera)
      if (lectura.current === control) setPensando(false)
    }
  }
  const pedirPersona = () => {
    setPersona(true)
    setError('')
    if (pensando) olvidarIA()
    if (asunto && ['cita', 'contacto', 'resumen'].includes(fase)) return
    const destino = asunto ?? asuntoDe('otro')
    setIdAsunto(destino.id)
    // El paso de la IA solo cuenta si va a estar en el recorrido de ese tema.
    setPaso(destino.preguntas.length + (!pensando && recepcion && hayQueRepasar(recepcion, destino.id) ? 3 : 2))
    setAtras(false)
  }
  const quitarPersona = () => {
    setPersona(false)
    if (relato.trim().length < 15 && ['documentos', 'cita', 'contacto', 'resumen'].includes(fase)) ir(pasoDe('relato'))
  }
  const volver = () => {
    if (pensando) olvidarIA()
    if (paso > 0) return ir(paso - 1)
    setIdAsunto(null)
    setAtras(true)
    setError('')
  }
  const elegirAsunto = (id: string, conserva: Record<string, string> = {}) => {
    if (id !== idAsunto) {
      setRespuestas(conserva)
      setTiene([])
    }
    setIdAsunto(id)
    ir(0)
  }
  // Si ya estaba con esa materia, continúa donde lo dejó.
  useEffect(() => {
    if (pedido && pedido.asunto !== idAsunto) elegirAsunto(pedido.asunto)
    // oxlint-disable-next-line react/exhaustive-deps -- solo al pedirlo, no al cambiar de materia dentro
  }, [pedido])

  const enviar = async () => {
    if (!asunto || enviando) return
    setError('')
    setEnviando(true)
    try {
      await enviarConsulta({ asunto: asunto.id, respuestas: completas, relato: relatoFinal, tiene, nombre, email, cita })
      setEnviada(true)
    } catch (e) {
      if (e instanceof Fallo && e.motivo === 'ocupada') {
        ir(pasoDe('cita'))
        return setError('Esa hora acaba de ocuparse. Elija otra, por favor.')
      }
      setError(e instanceof Fallo && e.motivo === 'limite' ? 'Hemos recibido muchas consultas. Inténtelo dentro de una hora.' : 'No se ha podido enviar. Compruebe la conexión y vuelva a intentarlo.')
    } finally {
      setEnviando(false)
    }
  }

  if (enviada && asunto) {
    return (
      <div className="p-6 sm:p-8">
        <h2 ref={titulo} tabIndex={-1} className="text-[30px] leading-tight outline-none">Su consulta ya está en el despacho</h2>
        <p className="mt-4">Un abogado la leerá antes de hablar con usted, así no tendrá que empezar de cero.</p>
        {cita && <p className="mt-4">Ha pedido cita para el <strong className="font-medium text-marino">{textoCita(cita)}</strong>. Todavía no está confirmada: el despacho le responderá por correo.</p>}
        <h3 className="mt-8 text-[20px]">Mientras tanto</h3>
        <ul className="mt-2 list-disc space-y-2 pl-5">{asunto.mientras.map((m) => <li key={m}>{m}</li>)}</ul>
        <p className="mt-8 text-[13px] text-gris">Demostración: el despacho es ficticio y ningún abogado real recibirá esta consulta.</p>
        <button type="button" className="boton boton-lleno mt-6" onClick={alCerrar}>Terminar</button>
      </div>
    )
  }

  const cabecera = {
    asunto: ['¿En qué podemos ayudarle?', 'Le haré unas preguntas breves y prepararé un resumen para su abogado.'],
    pregunta: [pregunta?.texto ?? '', ''],
    relato: ['Cuéntemelo con sus palabras', 'Qué pasó, con quién y qué le gustaría conseguir. No hace falta usar términos legales.'],
    repaso: pensando ? ['Estoy leyendo su relato', 'Tarda unos segundos.'] : ['¿Lo he entendido bien?', 'Lo propone una IA y puede equivocarse. Usted decide qué llega al abogado.'],
    documentos: ['¿Qué documentos tiene?', 'Marque los que ya tiene. Si le falta alguno, puede continuar igualmente.'],
    cita: ['¿Quiere pedir cita?', 'Es opcional. El despacho tiene que confirmarla, y pedirla no detiene ningún plazo.'],
    contacto: ['¿Cómo podemos localizarle?', 'Esto es una demostración: utilice un nombre y un correo inventados.'],
    resumen: ['Esto es lo que leerá su abogado', 'Revíselo. No se enviará nada hasta que usted lo confirme.'],
  }[fase]

  return (
    <>
      <div className="h-[3px] shrink-0 bg-linea" aria-hidden="true"><div className="avance" style={{ transform: `scaleX(${actual / (asunto ? total : 11)})` }} /></div>
      <div ref={cuerpo} className="grow overflow-y-auto overscroll-contain p-6 sm:p-8">
        <div key={`${idAsunto}-${paso}`} className="paso" style={{ '--desde': atras ? '-16px' : '16px' } as CSSProperties}>
        <p className="text-[13px] text-gris">Paso {actual} de {asunto ? total : 'unos 11'}</p>
        <h2 ref={titulo} tabIndex={-1} className="mt-2 text-[28px] leading-tight outline-none">{cabecera[0]}</h2>
        {cabecera[1] && <p className="mt-3 text-gris">{cabecera[1]}</p>}
        {(hayPeligro(respuestas) || recepcion?.peligro) && <div className="mt-5"><Peligro /></div>}

        <div className="mt-6">
          {fase === 'asunto' && (
            <ul className="space-y-2">
              {ASUNTOS.map((a) => <li key={a.id}><button type="button" className="opcion" onClick={() => elegirAsunto(a.id)}>{a.nombre}</button></li>)}
            </ul>
          )}

          {pregunta && (
            <ul className="space-y-2">
              {pregunta.opciones.map((o) => (
                <li key={o.valor}>
                  <button type="button" className="opcion" aria-pressed={respuestas[pregunta.id] === o.valor} onClick={() => { setRespuestas({ ...respuestas, [pregunta.id]: o.valor }); ir(paso + 1) }}>{o.valor}</button>
                </li>
              ))}
            </ul>
          )}

          {fase === 'relato' && (
            <form id="paso" noValidate onSubmit={(e) => { e.preventDefault(); if (relato.trim().length < 15) return setError('Escriba al menos una frase para que el abogado entienda qué ocurre.'); if (!conIA) olvidarIA(); else if (leido?.relato !== relato.trim()) void pedirIA(); ir(paso + 1) }}>
              <label htmlFor="relato" className="font-medium">Su relato</label>
              <textarea id="relato" className="campo mt-2 resize-y" rows={7} maxLength={2000} value={relato} aria-invalid={!!error} aria-describedby="error" onChange={(e) => setRelato(e.target.value)} />
              {RECEPCION_ACTIVA && (
                <div className="mt-5 rounded-[10px] bg-papel p-4">
                  <label className="flex cursor-pointer gap-4">
                    <input type="checkbox" className="mt-1 size-5 shrink-0 accent-marino" checked={conIA} aria-describedby="aviso-ia" onChange={(e) => setConIA(e.target.checked)} />
                    <span className="font-medium text-marino">Quiero que la IA lea mi relato</span>
                  </label>
                  <p id="aviso-ia" className="mt-1 ml-9 text-[14px]">Le propondrá el tema, preguntas y documentos. Para ello, su relato y sus respuestas se envían a Anthropic, la empresa de la IA Claude. Es opcional: sin marcarla, todo funciona igual.</p>
                </div>
              )}
            </form>
          )}

          {fase === 'repaso' && asunto && (
            <form id="paso" onSubmit={(e) => { e.preventDefault(); ir(paso + 1) }}>
              {recepcion ? (
                <RepasoIA recepcion={recepcion} asunto={asunto} extras={extras} quitadas={quitadas} alCambiar={(id) => elegirAsunto(id, urgentes(asunto.id, respuestas))}
                  alContestar={(p, r) => setExtras({ ...extras, [p]: r })} alMarcar={(t, avisar) => setQuitadas(avisar ? quitadas.filter((x) => x !== t) : [...quitadas, t])} />
              ) : <p role="status" className="text-gris">Si prefiere no esperar, pulse «Seguir sin la IA».</p>}
            </form>
          )}

          {fase === 'documentos' && asunto && (
            <form id="paso" onSubmit={(e) => { e.preventDefault(); ir(paso + 1) }}>
              {sinIA && <p role="status" className="mb-5 rounded-[10px] bg-papel p-4">La IA no está disponible ahora. No pasa nada: seguimos sin ella.</p>}
              <ul>
                {asunto.documentos.map((d) => (
                  <li key={d.id} className="border-t border-linea last:border-b">
                    <label className="flex cursor-pointer gap-4 py-3.5">
                      <input type="checkbox" className="mt-1 size-5 shrink-0 accent-marino" checked={tiene.includes(d.id)} onChange={(e) => setTiene(e.target.checked ? [...tiene, d.id] : tiene.filter((x) => x !== d.id))} />
                      <span><span className="font-medium text-marino">{d.nombre}</span><span className="block text-gris">{d.sirve}</span>{recepcion && paraAsunto(recepcion, asunto.id).documentos.includes(d.id) && <span className="mt-1 block text-[13px] text-marino">Puede ser útil en su caso, según la IA</span>}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </form>
          )}

          {fase === 'cita' && (
            <form id="paso" onSubmit={(e) => { e.preventDefault(); if (dia && !hora) return setError('Elija una hora, o «Prefiero no pedir cita».'); ir(paso + 1) }}>
              {!huecos ? <p role="status" className="text-gris">Buscando horas libres…</p> : dias.length === 0 ? <p>Ahora no podemos enseñarle horas libres. Continúe sin cita y el despacho le propondrá una.</p> : (
                <>
                  <label htmlFor="dia" className="font-medium">Día</label>
                  <select id="dia" className="campo mt-2" value={dia} onChange={(e) => { setDia(e.target.value); setHora(''); setError('') }}>
                    <option value="">Prefiero no pedir cita</option>
                    {dias.map((d) => <option key={d.fecha} value={d.fecha}>{fechaLarga(d.fecha)}</option>)}
                  </select>
                  {dia && (
                    <fieldset className="mt-5" aria-describedby="error">
                      <legend className="font-medium">Hora</legend>
                      <div className="mt-2 grid grid-cols-3 gap-2">
                        {dias.find((d) => d.fecha === dia)?.horas.map((h) => <button key={h} type="button" className="opcion tabular-nums" aria-pressed={hora === h} onClick={() => { setHora(h); setError('') }}>{h}</button>)}
                      </div>
                    </fieldset>
                  )}
                </>
              )}
            </form>
          )}

          {fase === 'contacto' && (
            <form id="paso" noValidate onSubmit={(e) => { e.preventDefault(); if (!nombre.trim()) return setError('Escriba un nombre.'); if (!correoValido(email)) return setError('Escriba un correo completo, por ejemplo nombre@example.com.'); if (!acepta) return setError('Marque la casilla para poder continuar.'); ir(paso + 1) }}>
              <label htmlFor="nombre" className="font-medium">Nombre</label>
              <input id="nombre" className="campo mt-2" autoComplete="off" maxLength={80} value={nombre} aria-describedby="error" onChange={(e) => setNombre(e.target.value)} />
              <label htmlFor="correo" className="mt-5 block font-medium">Correo electrónico</label>
              <input id="correo" type="email" className="campo mt-2" autoComplete="off" maxLength={120} value={email} aria-describedby="error" onChange={(e) => setEmail(e.target.value)} />
              <label className="mt-6 flex cursor-pointer gap-4">
                <input id="acepta" type="checkbox" className="mt-1 size-5 shrink-0 accent-marino" checked={acepta} aria-describedby="error" onChange={(e) => setAcepta(e.target.checked)} />
                <span>Acepto que se guarden mis respuestas para estudiar esta consulta. Los datos que he escrito son inventados.</span>
              </label>
              {/* En otra pestaña: aquí se perdería lo escrito. */}
              <a href="/privacidad" target="_blank" rel="noopener" className="enlace mt-2 ml-9 inline-block py-1">Qué se guarda y quién lo ve (se abre en otra pestaña)</a>
            </form>
          )}

          {fase === 'resumen' && asunto && (
            <form id="paso" onSubmit={(e) => { e.preventDefault(); void enviar() }}>
              {cita && <p className="mb-7 rounded-[10px] bg-papel p-4">Pide cita para el <strong className="font-medium text-marino">{textoCita(cita)}</strong>, si el despacho la confirma.</p>}
              <ResumenConsulta resumen={resumir({ asunto: asunto.id, respuestas: completas, relato: relatoFinal, tiene })} />
            </form>
          )}
          <p id="error" role="alert" className="mt-3 text-alerta">{error}</p>
        </div>
        </div>
      </div>

      <div className="border-t border-linea px-6 py-4 sm:px-8">
      <div className="flex items-center justify-between gap-3">
        <p className={`text-[13px] leading-snug text-gris ${asunto ? 'hidden' : ''}`}>Orienta, pero no sustituye a un abogado. {RECEPCION_ACTIVA ? 'Sigue un guion de preguntas, y la IA solo interviene si usted lo pide.' : 'En esta demostración sigue un guion de preguntas, sin IA.'}</p>
        {asunto && <button type="button" className="boton boton-discreto -ml-2.5" onClick={volver}>Volver</button>}
        {pensando && <button type="button" className="boton" onClick={olvidarIA}>Seguir sin la IA</button>}
        {asunto && fase !== 'pregunta' && !pensando && (
          <button type="submit" form="paso" className="boton boton-lleno" disabled={fase === 'cita' && !huecos}>{fase !== 'resumen' ? 'Continuar' : enviando ? 'Enviando…' : 'Confirmar y enviar'}</button>
        )}
      </div>
      {/* Un solo botón que cambia: así no se pierde el foco al pulsarlo. */}
      <p className="mt-2 text-[14px]">
        <span role="status">{persona && 'Ha pedido que le atienda una persona. '}</span>
        <button type="button" className="enlace py-1" onClick={persona ? quitarPersona : pedirPersona}>{persona ? 'Quitar' : 'Prefiero que me atienda una persona'}</button>
      </p>
      </div>
    </>
  )
}

export function Asistente({ pedido, alTerminar }: { pedido: Pedido | null; alTerminar: () => void }) {
  const dialogo = useRef<HTMLDialogElement>(null)
  const tarjeta = useRef<HTMLElement>(null)
  const [aviso, setAviso] = useState(false)
  const [sesion, setSesion] = useState(0)

  useEffect(() => {
    if (sessionStorage.getItem(VISTO)) return
    const espera = setTimeout(() => setAviso(true), 900)
    return () => clearTimeout(espera)
  }, [])

  // Al dejar atrás el inicio, el aviso se recoge en su botón para no tapar el contenido.
  useEffect(() => {
    const inicio = document.getElementById('inicio')
    if (!aviso || !inicio) return
    const observador = new IntersectionObserver(
      ([e]) => {
        if (!e?.isIntersecting && !tarjeta.current?.contains(document.activeElement)) setAviso(false)
      },
      { rootMargin: '-40% 0px 0px 0px' },
    )
    observador.observe(inicio)
    return () => observador.disconnect()
  }, [aviso])

  useEffect(() => {
    if (!pedido) return
    sessionStorage.setItem(VISTO, '1')
    setAviso(false)
    if (!dialogo.current?.open) dialogo.current?.showModal()
  }, [pedido])

  const ocultar = () => {
    sessionStorage.setItem(VISTO, '1')
    setAviso(false)
  }
  const abrir = () => {
    ocultar()
    dialogo.current?.showModal()
  }

  return (
    <>
      {aviso ? (
        <aside ref={tarjeta} aria-label="Asistente del despacho" className="aviso-asistente">
          <div className="flex items-start gap-4">
            <Lechuza className="size-10 sm:size-12" />
            <div>
              <p className="font-serif text-[20px] leading-tight sm:text-[23px] text-marino">¿No sabe por dónde empezar?</p>
              <p className="mt-2 sm:leading-relaxed">Nuestro asistente ordena su caso, le dice qué papeles reunir y prepara un resumen para su abogado.</p>
            </div>
          </div>
          <div className="mt-3 flex justify-end gap-2 sm:mt-5">
            <button type="button" className="boton boton-discreto" onClick={ocultar}>Ahora no</button>
            <button type="button" className="boton boton-lleno" onClick={abrir}>Contar mi caso</button>
          </div>
        </aside>
      ) : (
        <button type="button" className="pastilla-asistente" onClick={abrir}>
          <Lechuza className="size-9" />
          Contar mi caso
        </button>
      )}
      {/* Al cerrar con Escape se conserva lo escrito; solo se reinicia al terminar. */}
      <dialog ref={dialogo} className="panel-asistente" aria-label="Asistente del despacho">
        <div className="sobre-marino flex items-center gap-3 bg-marino px-6 py-4 text-crema sm:px-8">
          <Lechuza className="size-10" />
          <p className="grow leading-tight"><span className="block font-serif text-[20px]">Asistente del despacho</span><span className="text-[13px] text-crema/80">Demostración</span></p>
          <button type="button" className="boton boton-crema" onClick={() => dialogo.current?.close()}>Cerrar</button>
        </div>
        <Conversacion key={sesion} pedido={pedido} alCerrar={() => { dialogo.current?.close(); alTerminar(); setSesion(sesion + 1) }} />
      </dialog>
    </>
  )
}
