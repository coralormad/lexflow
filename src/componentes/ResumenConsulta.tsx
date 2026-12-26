import type { Resumen } from '../dominio/consulta'

/** Lo ve igual el cliente antes de enviar y el abogado al recibirlo. */
export function ResumenConsulta({ resumen: r }: { resumen: Resumen }) {
  return (
    <div className="space-y-7">
      {r.urgencias.length > 0 && (
        <section>
          <h3 className="text-[20px] text-alerta">Ver cuanto antes</h3>
          <ul className="mt-2">{r.urgencias.map((u) => <li key={u} className="font-medium">{u}</li>)}</ul>
        </section>
      )}
      <section>
        <h3 className="text-[20px]">Lo que cuenta el cliente</h3>
        <blockquote className="mt-2 whitespace-pre-line wrap-anywhere">«{r.relato}»</blockquote>
      </section>
      <section>
        <h3 className="text-[20px]">Datos del caso</h3>
        <dl className="mt-2">
          {r.hechos.map((h) => (
            <div key={h.pregunta} className="flex flex-wrap justify-between gap-x-6 border-b border-linea py-2">
              <dt className="text-gris">{h.pregunta}</dt>
              <dd className="font-medium">{h.respuesta}</dd>
            </div>
          ))}
        </dl>
      </section>
      <div className="grid gap-7 sm:grid-cols-2">
        <section>
          <h3 className="text-[20px]">Documentos que dice tener</h3>
          {r.tiene.length ? <ul className="mt-2 space-y-1.5">{r.tiene.map((d) => <li key={d.id}>{d.nombre}</li>)}</ul> : <p className="mt-2 text-gris">Ninguno por ahora</p>}
        </section>
        <section>
          <h3 className="text-[20px]">Documentos por conseguir</h3>
          {r.faltan.length ? <ul className="mt-2 space-y-1.5">{r.faltan.map((d) => <li key={d.id}>{d.nombre}</li>)}</ul> : <p className="mt-2 text-gris">No falta ninguno</p>}
        </section>
      </div>
    </div>
  )
}
