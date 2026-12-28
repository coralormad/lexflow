import { useEffect, useRef, useState } from 'react'
import { fechaCorta } from '../dominio/formato'
import { asuntoDe } from '../dominio/plazos'
import type { Expediente } from '../dominio/tipos'
import { useEstado } from '../estado'

export function CumplirVencimiento({ expediente: e, clase = '' }: { expediente: Expediente; clase?: string }) {
  const [abierto, setAbierto] = useState(false)
  return (
    <>
      <button type="button" className={`boton ${clase}`} aria-label={`Marcar como cumplido: ${asuntoDe(e)}`} onClick={() => setAbierto(true)}>Marcar cumplido</button>
      {abierto && <Confirmar expediente={e} alCerrar={() => setAbierto(false)} />}
    </>
  )
}

function Confirmar({ expediente: e, alCerrar }: { expediente: Expediente; alCerrar: () => void }) {
  const { cumplirVencimiento, aviso } = useEstado()
  const dialogo = useRef<HTMLDialogElement>(null)
  const [guardando, setGuardando] = useState(false)
  const [intentado, setIntentado] = useState(false)

  useEffect(() => {
    const nodo = dialogo.current
    if (nodo && !nodo.open) nodo.showModal()
  }, [])

  // Sin esperar al evento `close`: puede llegar tarde y cerrar lo que se abra a continuación.
  const cerrar = () => {
    dialogo.current?.close()
    alCerrar()
  }

  const confirmar = async () => {
    if (guardando) return
    setGuardando(true)
    setIntentado(true)
    const hecho = await cumplirVencimiento(e.id)
    setGuardando(false)
    if (hecho) cerrar()
  }

  return (
    <dialog ref={dialogo} className="dialogo" aria-labelledby="titulo-cumplir" onClose={alCerrar} onCancel={(ev) => { if (guardando) ev.preventDefault() }}>
      <div className="bg-marino px-6 py-7 text-left sm:px-8">
        <h2 id="titulo-cumplir" className="text-[32px] leading-tight text-crema">¿Vencimiento cumplido?</h2>
      </div>
      <div className="space-y-5 p-6 text-left sm:p-8">
        <p className="font-medium text-marino wrap-anywhere">{asuntoDe(e)}{e.ficha.fechaLimite && `, ${fechaCorta(e.ficha.fechaLimite)}`}</p>
        <p>Dejará de avisar y quedará anotado en la cronología. Para registrar el siguiente, edita la ficha del expediente.</p>
        <p role="alert" className="text-alerta">{intentado && !guardando && aviso}</p>
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className="boton boton-discreto" disabled={guardando} onClick={() => cerrar()}>Cancelar</button>
          <button type="button" className="boton boton-lleno" onClick={() => void confirmar()}>{guardando ? 'Guardando…' : 'Sí, está cumplido'}</button>
        </div>
      </div>
    </dialog>
  )
}
