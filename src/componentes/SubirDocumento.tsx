import { useEffect, useRef, useState } from 'react'
import { ACEPTA, leerArchivo, TIPOS_DOCUMENTO } from '../dominio/archivos'
import { posibleDuplicado, sugerirTipo } from '../dominio/clasificacion'
import type { Expediente } from '../dominio/tipos'
import { useEstado } from '../estado'
import { Campo, enfocarError, Selector } from './Campo'

export function SubirDocumento({ expediente, alCerrar }: { expediente: Expediente; alCerrar: () => void }) {
  const { subirDocumento, aviso } = useEstado()
  const dialogo = useRef<HTMLDialogElement>(null)
  const [titulo, setTitulo] = useState('')
  const [tipo, setTipo] = useState('Otro')
  const [repetido, setRepetido] = useState('')
  const [errores, setErrores] = useState<{ archivo?: string; tituloDocumento?: string }>({})
  const [subiendo, setSubiendo] = useState(false)
  const [intentado, setIntentado] = useState(false)
  const pendientes = expediente.requeridos.filter((r) => !r.recibido)

  useEffect(() => {
    const nodo = dialogo.current
    if (nodo && !nodo.open) nodo.showModal()
  }, [])

  const elegir = (archivo?: File) => {
    const a = archivo && leerArchivo(archivo)
    setErrores(a && 'error' in a ? { archivo: a.error } : {})
    setRepetido(a && 'mime' in a ? posibleDuplicado(expediente, { size: archivo.size, mime: a.mime })?.titulo ?? '' : '')
    if (a && 'titulo' in a) {
      setTitulo(a.titulo)
      setTipo(sugerirTipo(a.titulo))
    }
  }

  const enviar = async (formulario: HTMLFormElement) => {
    if (subiendo) return
    const datos = new FormData(formulario)
    const archivo = datos.get('archivo') as File
    const leido = archivo.name ? leerArchivo(archivo) : { error: 'Elige un archivo' }
    const nuevos: typeof errores = {}
    if ('error' in leido) nuevos.archivo = leido.error
    if (!titulo.trim()) nuevos.tituloDocumento = 'Escribe un título'
    setErrores(nuevos)
    if ('error' in leido || nuevos.tituloDocumento) return enfocarError(formulario, nuevos)
    setSubiendo(true)
    setIntentado(true)
    const hecho = await subirDocumento(expediente.id, archivo, { titulo: titulo.trim(), tipo, requerido: String(datos.get('requerido') ?? '') })
    setSubiendo(false)
    if (hecho) dialogo.current?.close()
  }

  return (
    <dialog ref={dialogo} className="dialogo" aria-labelledby="titulo-subir" onClose={alCerrar} onCancel={(ev) => { if (subiendo) ev.preventDefault() }}>
      <div className="bg-marino px-6 py-7 sm:px-8">
        <h2 id="titulo-subir" className="text-[32px] leading-tight text-crema">Subir archivo</h2>
        <p className="mt-2 text-crema/85 wrap-anywhere">Se guardará en {expediente.referencia}. Solo lo verá el equipo del despacho.</p>
      </div>
      <form noValidate className="space-y-5 p-6 sm:p-8" onSubmit={(ev) => { ev.preventDefault(); void enviar(ev.currentTarget) }}>
        <Campo id="archivo" etiqueta="Archivo" type="file" accept={ACEPTA} error={errores.archivo} ayuda="PDF, Word, Excel, imagen o texto, hasta 20 MB" onChange={(ev) => elegir(ev.target.files?.[0])} />
        {repetido && <p role="status" className="border-l-4 border-aviso bg-papel p-4 wrap-anywhere">Puede que ya esté: «{repetido}» tiene el mismo formato y tamaño.</p>}
        <Campo id="tituloDocumento" etiqueta="Título" maxLength={200} autoComplete="off" value={titulo} error={errores.tituloDocumento} onChange={(ev) => setTitulo(ev.target.value)} />
        <Selector id="tipo" etiqueta="Tipo" value={tipo} ayuda="Se propone por el nombre del archivo" onChange={(ev) => setTipo(ev.target.value)}>{TIPOS_DOCUMENTO.map((t) => <option key={t}>{t}</option>)}</Selector>
        {pendientes.length > 0 && (
          <Selector id="requerido" etiqueta="¿Es alguno de los documentos que faltan?" defaultValue="">
            <option value="">No</option>
            {pendientes.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}
          </Selector>
        )}
        <p role="alert" className="text-alerta">{intentado && !subiendo && aviso}</p>
        <div className="flex justify-end gap-2">
          <button type="button" className="boton boton-discreto" disabled={subiendo} onClick={() => dialogo.current?.close()}>Cancelar</button>
          <button type="submit" className="boton boton-lleno">{subiendo ? 'Subiendo…' : 'Subir'}</button>
        </div>
      </form>
    </dialog>
  )
}
