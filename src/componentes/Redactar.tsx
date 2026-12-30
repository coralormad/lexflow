import { useEffect, useRef, useState } from 'react'
import { HOY } from '../datos/demo'
import { clasificarExpediente } from '../dominio/clasificacion'
import { archivoDeTexto, huecos, PLANTILLAS, type Texto as TextoPlantilla } from '../dominio/plantillas'
import { calcularSenales } from '../dominio/radar'
import type { Expediente } from '../dominio/tipos'
import { useEstado } from '../estado'
import { Dictar, unirDictado } from './Dictar'
import { Campo, enfocarError, Selector, Texto } from './Campo'
import { ElegirCorreo, EnlaceCorreo } from './EnlaceCorreo'
import { EscribirConIA } from './EscribirConIA'

const LARGO = 8000

export function Redactar({ expediente: e, alCerrar }: { expediente: Expediente; alCerrar: () => void }) {
  const { subirDocumento, aviso: fallo } = useEstado()
  const dialogo = useRef<HTMLDialogElement>(null)
  const [id, setId] = useState(PLANTILLAS[0]!.id)
  // Cada plantilla conserva lo que se haya escrito al cambiar a otra.
  const [escritos, setEscritos] = useState<Record<string, TextoPlantilla>>({})
  const [aviso, setAviso] = useState('')
  const [error, setError] = useState<{ asunto?: string; cuerpo?: string }>({})
  const [guardando, setGuardando] = useState(false)
  const [intentado, setIntentado] = useState(false)
  const plantilla = PLANTILLAS.find((p) => p.id === id)!
  const t = escritos[id] ?? plantilla.componer(e, HOY)
  const quedan = huecos(t.asunto + t.cuerpo).length
  const dudas = calcularSenales(e, HOY).filter((s) => s.tipo === 'contradiccion')
  const correo = plantilla.clase === 'correo'
  const autos = id === 'aportacion' ? clasificarExpediente(e) : []

  useEffect(() => {
    const nodo = dialogo.current
    if (nodo && !nodo.open) nodo.showModal()
  }, [])

  const cambiar = (c: Partial<TextoPlantilla>) => {
    setAviso('')
    setEscritos({ ...escritos, [id]: { ...t, ...c } })
  }
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(t.cuerpo)
      setAviso('Texto copiado')
    } catch {
      setAviso('No se ha podido copiar. Selecciona el texto y cópialo a mano.')
    }
  }
  const guardar = async (formulario: HTMLFormElement) => {
    if (guardando) return
    const nuevos: typeof error = {}
    if (!t.asunto.trim()) nuevos.asunto = 'Escribe un título'
    if (!t.cuerpo.trim()) nuevos.cuerpo = 'El texto está vacío'
    setError(nuevos)
    if (Object.keys(nuevos).length) return enfocarError(formulario, nuevos)
    setGuardando(true)
    setIntentado(true)
    const hecho = await subirDocumento(e.id, archivoDeTexto(t), { titulo: `Borrador: ${t.asunto.trim()}`.slice(0, 200), tipo: correo ? 'Comunicación' : 'Escrito', requerido: '' })
    setGuardando(false)
    if (hecho) dialogo.current?.close()
  }

  return (
    <dialog ref={dialogo} className="dialogo" aria-labelledby="titulo-redactar" onClose={alCerrar} onCancel={(ev) => { if (guardando) ev.preventDefault() }}>
      <div className="bg-marino px-6 py-7 sm:px-8">
        <h2 id="titulo-redactar" className="text-[32px] leading-tight text-crema">Redactar</h2>
        <p className="mt-2 text-crema/85">Una plantilla con los datos de la ficha. Revísala: LexFlow no envía ni presenta nada.</p>
      </div>
      <form noValidate className="space-y-5 p-6 sm:p-8" onSubmit={(ev) => { ev.preventDefault(); void guardar(ev.currentTarget) }}>
        <Selector id="plantilla" etiqueta="Plantilla" value={id} onChange={(ev) => { setId(ev.target.value); setAviso(''); setError({}) }}>
          <optgroup label="Correos al cliente">{PLANTILLAS.filter((p) => p.clase === 'correo').map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</optgroup>
          <optgroup label="Escritos">{PLANTILLAS.filter((p) => p.clase === 'escrito').map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</optgroup>
        </Selector>
        {dudas.length > 0 && (
          <div className="border-l-4 border-aviso bg-papel p-4 wrap-anywhere">
            <p className="font-semibold text-aviso">Hay datos de la ficha en duda</p>
            <ul className="mt-1 space-y-1">{dudas.map((s) => <li key={s.texto + s.evidencia}>{s.evidencia}</li>)}</ul>
          </div>
        )}
        {autos.length > 0 && (
          <div className="rounded-bloque bg-papel p-4 wrap-anywhere">
            <p className="font-medium text-marino">{autos.length === 1 ? 'El número de autos sale de un documento. Compruébalo:' : 'Los documentos nombran varios procedimientos. Escribe el que corresponda:'}</p>
            {/* En otra pestaña: aquí se perdería lo escrito. */}
            <ul className="mt-1 space-y-1">{autos.map((c) => <li key={c.procedimiento + c.numero}>{c.procedimiento} {c.numero}, en <a className="enlace" target="_blank" rel="noreferrer" href={`/expedientes/${e.id}/documentos/${c.documento.id}?cita=${encodeURIComponent(c.cita)}`}>{c.documento.titulo}, pág.&nbsp;{c.pagina} (otra pestaña)</a></li>)}</ul>
          </div>
        )}
        {correo && <EscribirConIA key={id} expediente={e} proposito={plantilla.nombre} actual={t} alEscribir={cambiar} />}
        <Campo id="asunto" etiqueta={correo ? 'Asunto' : 'Título'} maxLength={180} autoComplete="off" value={t.asunto} error={error.asunto} onChange={(ev) => cambiar({ asunto: ev.target.value })} />
        <Texto id="cuerpo" etiqueta="Texto" rows={13} maxLength={LARGO} value={t.cuerpo} error={error.cuerpo} onChange={(ev) => cambiar({ cuerpo: ev.target.value })} />
        <Dictar key={`voz-${id}`} alDictar={(texto) => cambiar({ cuerpo: unirDictado(t.cuerpo, texto, LARGO) })} />
        <p className={quedan ? 'font-medium text-aviso' : 'text-ok'}>{quedan ? `${quedan === 1 ? 'Queda 1 dato' : `Quedan ${quedan} datos`} por completar: busca [COMPLETAR].` : 'No quedan datos por completar.'}</p>
        <p role="status" className="min-h-6 text-[14px] text-ok">{aviso}</p>
        <p role="alert" className="text-alerta">{intentado && !guardando && fallo}</p>
        {correo && e.cliente.email && <ElegirCorreo id="correo-redactar" />}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className="boton boton-discreto mr-auto" disabled={guardando} onClick={() => dialogo.current?.close()}>Cerrar</button>
          <button type="button" className="boton" onClick={() => void copiar()}>Copiar texto</button>
          {correo && e.cliente.email && <EnlaceCorreo className="boton" para={e.cliente.email} asunto={t.asunto} texto={t.cuerpo}>Abrir en el correo</EnlaceCorreo>}
          <button type="submit" className="boton boton-lleno">{guardando ? 'Guardando…' : 'Guardar borrador'}</button>
        </div>
      </form>
    </dialog>
  )
}
