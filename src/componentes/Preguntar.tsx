import { useState } from 'react'
import { Link } from 'react-router'
import { HOY } from '../datos/demo'
import { responder, SUGERENCIAS } from '../dominio/preguntas'
import type { Expediente } from '../dominio/tipos'

/** Responde con reglas y con lo que hay en el expediente. La respuesta se rehace si algo cambia. */
export function Preguntar({ expediente }: { expediente: Expediente }) {
  const [texto, setTexto] = useState('')
  const [pregunta, setPregunta] = useState('')
  const r = pregunta ? responder(pregunta, expediente, HOY) : null
  const preguntar = (p: string) => { setTexto(p); setPregunta(p.trim()) }

  return (
    <div>
      <form className="flex flex-wrap items-end gap-2" onSubmit={(ev) => { ev.preventDefault(); preguntar(texto) }}>
        <div className="min-w-0 flex-1 basis-[220px]">
          <label htmlFor="pregunta" className="mb-1.5 block font-medium text-marino">Tu pregunta</label>
          <input id="pregunta" className="campo" autoComplete="off" maxLength={200} value={texto} onChange={(ev) => setTexto(ev.target.value)} />
        </div>
        <button type="submit" className="boton boton-lleno min-h-[42px]">Preguntar</button>
      </form>
      <div className="mt-3 flex flex-wrap gap-2">
        {SUGERENCIAS.map((s) => <button key={s} type="button" className="boton" onClick={() => preguntar(s)}>{s}</button>)}
      </div>
      <div role="status" className="mt-5">
        {r && (
          <div className="border-l-4 border-marino bg-papel p-4 wrap-anywhere">
            <p className="font-semibold text-marino">{r.titulo}</p>
            <ul className="mt-2 space-y-1.5">{r.lineas.map((l, i) => <li key={i}>{l}</li>)}</ul>
            {r.origen.length > 0 && (
              <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
                {r.origen.map((o) => (o.destino.startsWith('#')
                  ? <a key={o.destino} href={o.destino} className="enlace">{o.texto}</a>
                  : <Link key={o.destino} to={o.destino} className="enlace">{o.texto}</Link>))}
              </p>
            )}
          </div>
        )}
        {pregunta && !r && <p className="border-l-4 border-aviso bg-papel p-4 wrap-anywhere">No encuentro nada sobre «{pregunta}» en este expediente. Prueba con una sola palabra, por ejemplo «demanda».</p>}
      </div>
      <p className="mt-3 text-[14px] text-gris">Responde con reglas, sin IA, y solo con lo que hay en este expediente.</p>
    </div>
  )
}
