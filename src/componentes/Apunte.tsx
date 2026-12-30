import { useState } from 'react'
import { HOY } from '../datos/demo'
import { anotarGasto, anotarHora } from '../datos/economia'
import { comoReloj, leerGasto, leerHora, type FormularioApunte } from '../dominio/economia'
import type { Errores } from '../dominio/gestion'
import { Campo, enfocarError, Selector } from './Campo'
import { Dialogo } from './Dialogo'
import type { UsoEconomia } from './useEconomia'

const PRECIO = 'lexflow-precio-hora'
const VACIO: FormularioApunte = { dia: '', concepto: '', duracion: '', precio: '', importe: '', facturable: '', suplido: '' }

/** Anota horas o un gasto. `minutos` llega del cronómetro. */
export function Apunte({ tipo, expediente, minutos, economia, alGuardar, alCerrar }: { tipo: 'hora' | 'gasto'; expediente: string; minutos?: number; economia: UsoEconomia; alGuardar?: () => void; alCerrar: () => void }) {
  const [errores, setErrores] = useState<Errores<FormularioApunte>>({})
  const { ocupado, aviso, hacer } = economia

  const enviar = async (formulario: HTMLFormElement) => {
    const f = { ...VACIO, ...Object.fromEntries(new FormData(formulario)) } as FormularioApunte
    const hora = tipo === 'hora' ? leerHora(f, HOY) : null
    const gasto = tipo === 'gasto' ? leerGasto(f, HOY) : null
    const mal = hora?.errores ?? gasto?.errores
    setErrores(mal ?? {})
    if (mal) return enfocarError(formulario, mal)
    const hecho = await hacer(() => (hora?.valor ? anotarHora(expediente, hora.valor) : anotarGasto(expediente, gasto!.valor!)))
    if (!hecho) return
    if (hora) localStorage.setItem(PRECIO, f.precio.trim())
    alGuardar?.()
    alCerrar()
  }

  return (
    <Dialogo id="titulo-apunte" titulo={tipo === 'hora' ? 'Anotar horas' : 'Anotar gasto'} nota={tipo === 'hora' ? 'Quedan pendientes hasta que se incluyan en una minuta.' : 'Un suplido se le pide al cliente; el resto resta a la rentabilidad.'} bloqueado={ocupado} alCerrar={alCerrar}>
      <form noValidate className="space-y-5 p-6 sm:p-8" onSubmit={(ev) => { ev.preventDefault(); void enviar(ev.currentTarget) }}>
        <Campo id="concepto" etiqueta="Concepto" maxLength={300} autoComplete="off" error={errores.concepto} ayuda={tipo === 'hora' ? 'Aparecerá en la minuta' : undefined} autoFocus />
        <div className="grid gap-5 sm:grid-cols-2">
          <Campo id="dia" etiqueta="Fecha" type="date" min="2000-01-01" max={HOY} defaultValue={HOY} error={errores.dia} />
          {tipo === 'hora' ? (
            <>
              <Campo id="duracion" etiqueta="Tiempo" autoComplete="off" defaultValue={minutos ? comoReloj(minutos) : ''} error={errores.duracion} ayuda="1:30, 1,5 o 45 min" />
              <Campo id="precio" etiqueta="Precio por hora (€)" inputMode="decimal" autoComplete="off" defaultValue={localStorage.getItem(PRECIO) ?? ''} error={errores.precio} ayuda="Se recuerda en este navegador" />
              <Selector id="facturable" etiqueta="¿Se cobra al cliente?" defaultValue="si"><option value="si">Sí</option><option value="no">No, solo se registra</option></Selector>
            </>
          ) : (
            <>
              <Campo id="importe" etiqueta="Importe (€)" inputMode="decimal" autoComplete="off" error={errores.importe} />
              <Selector id="suplido" etiqueta="Quién lo paga" ancho defaultValue="no"><option value="no">El despacho: es un coste propio</option><option value="si">El cliente: suplido, sin IVA</option></Selector>
            </>
          )}
        </div>
        <p role="alert" className="text-alerta">{!ocupado && aviso}</p>
        <div className="flex justify-end gap-2">
          <button type="button" className="boton boton-discreto" disabled={ocupado} onClick={alCerrar}>Cancelar</button>
          <button type="submit" className="boton boton-lleno">{ocupado ? 'Guardando…' : 'Anotar'}</button>
        </div>
      </form>
    </Dialogo>
  )
}
