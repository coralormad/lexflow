import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { borrarApunte } from '../datos/economia'
import { comoReloj, minutosDeReloj, mostrarDuracion, pendiente, rentabilidad } from '../dominio/economia'
import { fechaCorta } from '../dominio/formato'
import type { Expediente } from '../dominio/tipos'
import { Apunte } from './Apunte'
import { useTramo } from './Buscador'
import { EmitirMinuta, euros } from './EmitirMinuta'
import { useEconomia } from './useEconomia'

const clave = (id: string) => `lexflow-cronometro-${id}`

/** Guarda solo la hora de inicio: sigue contando aunque se cierre la pestaña. */
function useCronometro(expediente: string) {
  const [inicio, setInicio] = useState(() => Number(localStorage.getItem(clave(expediente))) || null)
  const [ahora, setAhora] = useState(Date.now)
  useEffect(() => {
    if (!inicio) return
    setAhora(Date.now())
    const reloj = setInterval(() => setAhora(Date.now()), 15_000)
    return () => clearInterval(reloj)
  }, [inicio])
  return {
    corriendo: inicio !== null,
    minutos: inicio ? minutosDeReloj(ahora - inicio) : null,
    empezar: () => { const t = Date.now(); localStorage.setItem(clave(expediente), String(t)); setInicio(t) },
    quitar: () => { localStorage.removeItem(clave(expediente)); setInicio(null) },
  }
}

export function HorasYGastos({ expediente: e }: { expediente: Expediente }) {
  const economia = useEconomia()
  const reloj = useCronometro(e.id)
  const [abierto, setAbierto] = useState<'hora' | 'cronometro' | 'gasto' | 'minuta' | null>(null)
  const { datos, fallo, textoFallo, aviso, ocupado, hacer, cargar } = economia
  const lista = datos ? [
    ...datos.horas.filter((h) => h.expediente === e.id).map((h) => ({ ...h, tabla: 'horas' as const, detalle: `${mostrarDuracion(h.minutos)}${h.facturable ? ` a ${euros(h.precio)}/h` : ', no se cobra'}` })),
    ...datos.gastos.filter((g) => g.expediente === e.id).map((g) => ({ ...g, tabla: 'gastos' as const, detalle: `${euros(g.importe)}, ${g.suplido ? 'suplido' : 'gasto del despacho'}` })),
  ].sort((a, b) => b.fecha.localeCompare(a.fecha)) : []
  const { visibles, mas } = useTramo(lista, e.id)
  if (!datos) return fallo ? <p className="text-gris">{textoFallo} {fallo !== 'sin_instalar' && <button type="button" className="boton ml-2" onClick={() => void cargar()}>Reintentar</button>}</p> : <p className="text-gris">Cargando…</p>

  const p = pendiente(datos, e.id)
  const r = rentabilidad(datos, e.id)
  const cerrar = () => setAbierto(null)

  return (
    <>
      {(abierto === 'hora' || abierto === 'cronometro') && <Apunte tipo="hora" expediente={e.id} economia={economia} minutos={abierto === 'cronometro' ? reloj.minutos ?? undefined : undefined} alGuardar={abierto === 'cronometro' ? reloj.quitar : undefined} alCerrar={cerrar} />}
      {abierto === 'gasto' && <Apunte tipo="gasto" expediente={e.id} economia={economia} alCerrar={cerrar} />}
      {abierto === 'minuta' && <EmitirMinuta expediente={e} economia={economia} alCerrar={cerrar} />}

      <div className="flex flex-wrap gap-2">
        {reloj.corriendo ? (
          <>
            <button type="button" className="boton boton-lleno" onClick={() => setAbierto('cronometro')}>Parar y anotar{reloj.minutos !== null && ` ${comoReloj(reloj.minutos)}`}</button>
            <button type="button" className="boton boton-discreto" onClick={reloj.quitar}>Descartar tiempo</button>
          </>
        ) : <button type="button" className="boton" onClick={reloj.empezar}>Empezar a contar</button>}
        <button type="button" className="boton" onClick={() => setAbierto('hora')}>Anotar horas</button>
        <button type="button" className="boton" onClick={() => setAbierto('gasto')}>Anotar gasto</button>
        {datos.gestiona && p.horas.length + p.suplidos.length > 0 && <button type="button" className="boton" onClick={() => setAbierto('minuta')}>Preparar minuta</button>}
      </div>
      {reloj.corriendo && reloj.minutos === null && <p role="status" className="mt-3 text-aviso">El cronómetro lleva 12 horas o más en marcha. Al pararlo, escribe tú el tiempo trabajado.</p>}
      <p className="mt-4">{lista.length === 0 ? 'Todavía no hay horas ni gastos anotados.' : <>{mostrarDuracion(r.minutos)} dedicadas. Pendiente de minuta: <span className="font-medium text-marino">{euros(r.porFacturar)}</span> sin IVA.{!datos.gestiona && ' Solo ves lo que has anotado tú.'}</>}</p>
      {!abierto && aviso && <p role="alert" className="mt-2 text-alerta">{aviso}</p>}
      <ul className="mt-2">
        {visibles.map((x) => {
          const minuta = datos.minutas.find((m) => m.id === x.minuta)
          return (
            <li key={x.id} className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-6 gap-y-1 border-b border-trazo py-3">
              <span className="min-w-0 wrap-anywhere">{x.concepto}<span className="block text-[14px] text-gris">{fechaCorta(x.fecha)}, {x.detalle}{x.autor && `, ${x.autor}`}</span></span>
              {minuta ? <Link className="enlace ml-auto shrink-0" to={`/economia/minutas/${minuta.id}`}>{minuta.numero}</Link> : x.minuta ? <span className="ml-auto shrink-0 text-gris">En una minuta</span> : <button type="button" className="boton boton-discreto ml-auto" disabled={ocupado} aria-label={`Borrar: ${x.concepto}`} onClick={() => { if (confirm(`¿Borrar «${x.concepto}»? No se puede deshacer.`)) void hacer(() => borrarApunte(x.tabla, x.id)) }}>Borrar</button>}
            </li>
          )
        })}
      </ul>
      {mas}
    </>
  )
}
