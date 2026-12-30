import { useState } from 'react'
import { useNavigate } from 'react-router'
import { emitirMinuta } from '../datos/economia'
import { importeHora, mostrarDuracion, pendiente, totales } from '../dominio/economia'
import { fechaCorta, mostrarValor } from '../dominio/formato'
import type { Expediente } from '../dominio/tipos'
import { Selector } from './Campo'
import { Dialogo } from './Dialogo'
import type { UsoEconomia } from './useEconomia'

export const euros = (n: number) => mostrarValor('cuantia', n.toFixed(2))

/** Enseña lo que se va a emitir. El total que se ve viaja con la orden: si algo ha cambiado, no se emite. */
export function EmitirMinuta({ expediente: e, economia, alCerrar }: { expediente: Expediente; economia: UsoEconomia; alCerrar: () => void }) {
  const navegar = useNavigate()
  const [iva, setIva] = useState(21)
  const [irpf, setIrpf] = useState(0)
  const { datos, ocupado, aviso, hacer } = economia
  if (!datos) return null
  const p = pendiente(datos, e.id)
  const t = totales(p.base, p.totalSuplidos, iva, irpf)
  const vacia = p.horas.length + p.suplidos.length === 0

  const emitir = async () => {
    const hecho = await hacer(() => emitirMinuta(e.id, iva, irpf, t.total))
    if (hecho) navegar(`/economia/minutas/${hecho.valor}`)
  }

  return (
    <Dialogo id="titulo-minuta" titulo="Preparar minuta" nota="Es una proforma: no sustituye a la factura legal ni se envía a nadie." bloqueado={ocupado} alCerrar={alCerrar}>
      <div className="space-y-5 p-6 sm:p-8">
        <p className="wrap-anywhere">{e.referencia}, <span className="font-medium text-marino">{e.cliente.nombre}</span>{!e.cliente.nif && <span className="block text-aviso">La ficha del cliente no tiene NIF.</span>}</p>
        {vacia ? <p>No queda nada pendiente de este expediente.</p> : (
          <ul className="max-h-[34dvh] overflow-y-auto border-y border-linea" tabIndex={0} aria-label="Conceptos">
            {p.horas.map((h) => <li key={h.id} className="flex flex-wrap justify-between gap-x-4 border-b border-linea py-2 last:border-0"><span className="min-w-0 flex-1 basis-[200px] wrap-anywhere">{h.concepto}<span className="block text-[14px] text-gris">{fechaCorta(h.fecha)}, {mostrarDuracion(h.minutos)} a {euros(h.precio)}</span></span><span className="ml-auto shrink-0">{euros(importeHora(h))}</span></li>)}
            {p.suplidos.map((g) => <li key={g.id} className="flex flex-wrap justify-between gap-x-4 border-b border-linea py-2 last:border-0"><span className="min-w-0 flex-1 basis-[200px] wrap-anywhere">{g.concepto}<span className="block text-[14px] text-gris">{fechaCorta(g.fecha)}, suplido</span></span><span className="ml-auto shrink-0">{euros(g.importe)}</span></li>)}
          </ul>
        )}
        <div className="grid gap-5 sm:grid-cols-2">
          <Selector id="iva" etiqueta="IVA" value={iva} onChange={(ev) => setIva(Number(ev.target.value))}>{[21, 10, 4, 0].map((x) => <option key={x} value={x}>{x} %</option>)}</Selector>
          <Selector id="irpf" etiqueta="Retención de IRPF" value={irpf} onChange={(ev) => setIrpf(Number(ev.target.value))}>{[0, 7, 15, 19].map((x) => <option key={x} value={x}>{x ? `${x} %` : 'Sin retención'}</option>)}</Selector>
        </div>
        <Totales base={p.base} iva={iva} irpf={irpf} suplidos={p.totalSuplidos} {...t} />
        <p role="alert" className="text-alerta">{!ocupado && aviso}</p>
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className="boton boton-discreto" disabled={ocupado} onClick={alCerrar}>Cancelar</button>
          <button type="button" className="boton boton-lleno" disabled={vacia || ocupado} onClick={() => void emitir()}>{ocupado ? 'Emitiendo…' : `Emitir por ${euros(t.total)}`}</button>
        </div>
      </div>
    </Dialogo>
  )
}

export function Totales(t: { base: number; iva: number; cuotaIva: number; irpf: number; cuotaIrpf: number; suplidos: number; total: number }) {
  const filas: [string, number][] = [['Honorarios', t.base], [`IVA ${t.iva} %`, t.cuotaIva], ...(t.irpf ? [[`Retención IRPF ${t.irpf} %`, -t.cuotaIrpf] as [string, number]] : []), ...(t.suplidos ? [['Suplidos', t.suplidos] as [string, number]] : [])]
  return (
    <dl className="ml-auto max-w-[340px] space-y-1.5">
      {filas.map(([n, v]) => <div key={n} className="flex justify-between gap-6"><dt className="text-gris">{n}</dt><dd className="whitespace-nowrap">{euros(v)}</dd></div>)}
      <div className="flex justify-between gap-6 border-t border-marino/30 pt-2 text-[18px] font-semibold text-marino"><dt>Total</dt><dd className="whitespace-nowrap">{euros(t.total)}</dd></div>
    </dl>
  )
}
