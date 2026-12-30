import type { Asunto } from '../dominio/consulta'
import { paraAsunto, type Recepcion } from '../dominio/recepcion'
import { SENALES, type TipoSenal } from '../dominio/senales'

/** Lo que propone la IA tras leer el relato. Nada vale hasta que lo confirma quien consulta. */
export function RepasoIA({ recepcion: r, asunto, extras, quitadas, alCambiar, alContestar, alMarcar }: {
  recepcion: Recepcion
  asunto: Asunto
  extras: Record<string, string>
  quitadas: TipoSenal[]
  alCambiar: (id: string) => void
  alContestar: (pregunta: string, respuesta: string) => void
  alMarcar: (tipo: TipoSenal, avisar: boolean) => void
}) {
  const { sugerido, preguntas } = paraAsunto(r, asunto.id)
  return (
    <div className="space-y-8">
      {sugerido && (
        <section className="rounded-[10px] bg-papel p-5">
          <h3 className="text-[20px]">¿Es más bien este tema?</h3>
          <p className="mt-2">Eligió «{asunto.nombre}». Por lo que cuenta, puede encajar mejor «{sugerido.nombre}».</p>
          <button type="button" className="boton mt-4" onClick={() => alCambiar(sugerido.id)}>Cambiar de tema</button>
          <p className="mt-3 text-[13px] text-gris">Si lo cambia, le haré las preguntas de ese tema y su relato se conserva. Si prefiere dejarlo como está, siga adelante.</p>
        </section>
      )}
      {r.senales.length > 0 && (
        <section>
          <h3 className="text-[20px]">Avisaré al abogado de esto</h3>
          <ul className="mt-2">
            {r.senales.map((s) => (
              <li key={s.tipo} className="border-t border-linea last:border-b">
                <label className="flex cursor-pointer gap-4 py-3.5">
                  <input type="checkbox" className="mt-1 size-5 shrink-0 accent-marino" checked={!quitadas.includes(s.tipo)} onChange={(e) => alMarcar(s.tipo, e.target.checked)} />
                  <span className="min-w-0"><span className="font-medium text-marino">{SENALES[s.tipo].texto}</span><span className="block text-gris wrap-anywhere">Usted ha escrito: «{s.frase}»</span></span>
                </label>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[13px] text-gris">Quite la marca si no es así.</p>
        </section>
      )}
      {preguntas.length > 0 && (
        <section>
          <h3 className="text-[20px]">Le ayudaría al abogado saber</h3>
          <p className="mt-1 text-gris">Puede dejarlas en blanco.</p>
          {preguntas.map((p, i) => (
            <div key={p} className="mt-5">
              <label htmlFor={`extra-${i}`} className="font-medium wrap-anywhere">{p}</label>
              <input id={`extra-${i}`} className="campo mt-2" autoComplete="off" maxLength={250} value={extras[p] ?? ''} onChange={(e) => alContestar(p, e.target.value)} />
            </div>
          ))}
        </section>
      )}
      {r.dudas.length > 0 && (
        <section>
          <h3 className="text-[20px]">Sobre lo que pregunta</h3>
          <dl className="mt-2 space-y-4">
            {r.dudas.map((d) => <div key={d.id}><dt className="font-medium text-marino">{d.pregunta}</dt><dd className="mt-1">{d.respuesta}</dd></div>)}
          </dl>
        </section>
      )}
    </div>
  )
}
