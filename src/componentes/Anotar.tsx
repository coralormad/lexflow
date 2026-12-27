import { useEffect, useRef, useState } from 'react'
import { HOY } from '../datos/demo'
import { CLASES_ACTUACION, leerNovedad, type FormularioNovedad, type Novedad } from '../dominio/novedades'
import type { Errores } from '../dominio/gestion'
import type { Expediente } from '../dominio/tipos'
import { useEstado } from '../estado'
import { Campo, enfocarError, Selector, Texto } from './Campo'

const TEXTOS = {
  actuacion: { titulo: 'Anotar en la cronología', nota: 'Una llamada, una reunión o cualquier novedad del asunto.', boton: 'Anotar' },
  tarea: { titulo: 'Nueva tarea', nota: 'Aparecerá en la Agenda, y en el Radar cuando llegue su fecha.', boton: 'Crear tarea' },
  documento: { titulo: 'Pedir un documento', nota: 'Se añade a la lista y se prepara un mensaje para el cliente. No se envía nada.', boton: 'Añadir a la lista' },
}

export function Anotar({ tipo, expediente, alCerrar }: { tipo: Novedad['tipo']; expediente: Expediente; alCerrar: () => void }) {
  const { anadir, aviso } = useEstado()
  const dialogo = useRef<HTMLDialogElement>(null)
  const [errores, setErrores] = useState<Errores<FormularioNovedad>>({})
  const [guardando, setGuardando] = useState(false)
  const [intentado, setIntentado] = useState(false)
  const { titulo, nota, boton } = TEXTOS[tipo]

  useEffect(() => {
    const nodo = dialogo.current
    if (nodo && !nodo.open) nodo.showModal()
  }, [])

  const enviar = async (formulario: HTMLFormElement) => {
    if (guardando) return
    const r = leerNovedad(tipo, { clase: 'Nota', dia: '', detalle: '', ...Object.fromEntries(new FormData(formulario)) }, expediente, HOY)
    setErrores(r.errores ?? {})
    if (r.errores) return enfocarError(formulario, r.errores)
    setGuardando(true)
    setIntentado(true)
    const hecho = await anadir(expediente.id, r.valor)
    setGuardando(false)
    if (hecho) dialogo.current?.close()
  }

  return (
    <dialog ref={dialogo} className="dialogo" aria-labelledby="titulo-anotar" onClose={alCerrar} onCancel={(ev) => { if (guardando) ev.preventDefault() }}>
      <div className="bg-marino px-6 py-7 sm:px-8">
        <h2 id="titulo-anotar" className="text-[32px] leading-tight text-crema">{titulo}</h2>
        <p className="mt-2 text-crema/85">{nota}</p>
      </div>
      <form noValidate className="space-y-5 p-6 sm:p-8" onSubmit={(ev) => { ev.preventDefault(); void enviar(ev.currentTarget) }}>
        {tipo === 'actuacion' && (
          <>
            <Selector id="clase" etiqueta="Tipo" defaultValue="Llamada">{CLASES_ACTUACION.map((c) => <option key={c}>{c}</option>)}</Selector>
            <Texto id="detalle" etiqueta="Qué ha pasado" maxLength={4000} error={errores.detalle} autoFocus />
            <Campo id="dia" etiqueta="Fecha" type="date" min="2000-01-01" max={HOY} defaultValue={HOY} error={errores.dia} ayuda="No se podrá borrar: la cronología conserva todo" />
          </>
        )}
        {tipo === 'tarea' && (
          <>
            <Campo id="detalle" etiqueta="Qué hay que hacer" maxLength={300} autoComplete="off" error={errores.detalle} autoFocus />
            <Campo id="dia" etiqueta="Para cuándo" type="date" min="2000-01-01" max="2100-12-31" defaultValue={HOY} error={errores.dia} />
          </>
        )}
        {tipo === 'documento' && <Campo id="detalle" etiqueta="Documento que falta" maxLength={200} autoComplete="off" error={errores.detalle} ayuda="Por ejemplo, «Contrato de trabajo»" autoFocus />}
        <p role="alert" className="text-alerta">{intentado && !guardando && aviso}</p>
        <div className="flex justify-end gap-2">
          <button type="button" className="boton boton-discreto" disabled={guardando} onClick={() => dialogo.current?.close()}>Cancelar</button>
          <button type="submit" className="boton boton-lleno">{guardando ? 'Guardando…' : boton}</button>
        </div>
      </form>
    </dialog>
  )
}
