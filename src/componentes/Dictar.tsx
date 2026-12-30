import { useEffect, useRef, useState } from 'react'

/** Lo mínimo de la API de voz del navegador, que TypeScript no incluye. */
interface Reconocimiento {
  lang: string
  continuous: boolean
  onresult: ((ev: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null
  onerror: ((ev: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void
  abort(): void
  stop(): void
}
const ventana = window as unknown as Record<string, (new () => Reconocimiento) | undefined>
const Voz = ventana.SpeechRecognition ?? ventana.webkitSpeechRecognition

const FALLOS: Record<string, string> = {
  'not-allowed': 'El navegador no tiene permiso para usar el micrófono.',
  'service-not-allowed': 'Este navegador no permite dictar aquí.',
  'audio-capture': 'No se ha encontrado ningún micrófono.',
  network: 'El dictado necesita conexión.',
  'language-not-supported': 'Este navegador no reconoce el español.',
}

/** Añade al texto lo que se dicta. Usa el reconocimiento del navegador: donde no existe, no aparece. */
export function Dictar({ alDictar }: { alDictar: (texto: string) => void }) {
  const voz = useRef<Reconocimiento | null>(null)
  const destino = useRef(alDictar)
  const [oyendo, setOyendo] = useState(false)
  const [fallo, setFallo] = useState('')
  useEffect(() => { destino.current = alDictar })
  useEffect(() => () => {
    if (voz.current) voz.current.onresult = null
    voz.current?.abort()
  }, [])
  if (!Voz) return null

  const empezar = () => {
    const v = new Voz()
    v.lang = 'es-ES'
    v.continuous = true
    v.onresult = (ev) => {
      // De una vez: dos avisos seguidos partirían del mismo texto y el segundo borraría el primero.
      const texto = Array.from(ev.results).slice(ev.resultIndex).filter((r) => r.isFinal).map((r) => r[0]!.transcript.trim()).join(' ')
      if (texto) destino.current(texto)
    }
    v.onerror = (ev) => { if (ev.error !== 'aborted' && ev.error !== 'no-speech') setFallo(FALLOS[ev.error] ?? 'El dictado se ha interrumpido.') }
    v.onend = () => { voz.current = null; setOyendo(false) }
    setFallo('')
    try {
      v.start()
      voz.current = v
      setOyendo(true)
    } catch {
      setFallo('No se ha podido empezar a dictar.')
    }
  }

  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
      <button type="button" className={`boton ${oyendo ? 'boton-lleno' : ''}`} aria-pressed={oyendo} onClick={() => (oyendo ? voz.current?.stop() : empezar())}>{oyendo ? 'Dejar de dictar' : 'Dictar'}</button>
      <span role="status" className="min-w-0 flex-1 text-[14px] text-gris">{fallo || (oyendo ? 'Escuchando…' : 'Tu navegador puede enviar el audio a su proveedor. LexFlow no lo guarda.')}</span>
    </div>
  )
}

/** Une lo dictado con lo escrito, con un solo espacio. */
export const unirDictado = (antes: string, nuevo: string, maximo: number) => `${antes}${antes && !/\s$/.test(antes) ? ' ' : ''}${nuevo}`.slice(0, maximo)
