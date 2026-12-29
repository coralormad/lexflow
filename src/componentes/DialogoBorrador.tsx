import { useEffect, useRef, useState } from 'react'
import { huecos } from '../dominio/plantillas'
import type { Expediente } from '../dominio/tipos'
import { useEstado } from '../estado'
import { ElegirCorreo, EnlaceCorreo } from './EnlaceCorreo'
import { EscribirConIA } from './EscribirConIA'

export function DialogoBorrador({ expediente, alCerrar }: { expediente: Expediente; alCerrar: () => void }) {
  const { aprobarBorrador, marcarEnviado, aviso: fallo } = useEstado()
  const dialogo = useRef<HTMLDialogElement>(null)
  const borrador = expediente.borrador
  const [texto, setTexto] = useState(borrador?.texto ?? '')
  const [aviso, setAviso] = useState('')

  useEffect(() => {
    const nodo = dialogo.current
    if (nodo && !nodo.open) nodo.showModal()
  }, [])

  if (!borrador) return null
  const { aprobado, asunto } = borrador
  const { cliente } = expediente
  const quedan = huecos(texto).length > 0

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto)
      setAviso('Texto copiado')
    } catch {
      setAviso('No se ha podido copiar. Selecciona el texto y cópialo a mano.')
    }
  }

  return (
    <dialog ref={dialogo} className="dialogo" aria-labelledby="titulo-borrador" onClose={alCerrar}>
      <div className="bg-marino px-6 py-7 text-left text-crema sm:px-8">
        <h2 id="titulo-borrador" className="text-[32px] leading-tight text-crema">
          Solicitar documentación
        </h2>
        <p className="mt-2 text-crema/85">
          {aprobado
            ? 'Borrador aprobado. LexFlow no envía correos: hazlo desde tu cuenta y después regístralo.'
            : 'Revisa el mensaje y corrígelo si hace falta. No se enviará nada sin tu aprobación.'}
        </p>
      </div>
      <div className="p-6 text-left sm:p-8">
        <dl className="grid grid-cols-[72px_1fr] gap-y-1 border-b border-linea pb-4">
          <dt className="text-gris">Para</dt>
          <dd className="wrap-anywhere">{cliente.contacto} ({cliente.email || 'sin correo registrado'})</dd>
          <dt className="text-gris">Asunto</dt>
          <dd>{asunto}</dd>
        </dl>
        {!aprobado && <div className="mt-5"><EscribirConIA expediente={expediente} proposito="Pedir al cliente los documentos que faltan" asuntoFijo actual={{ asunto, cuerpo: texto }} alEscribir={(c) => { setTexto(c.cuerpo); setAviso('') }} /></div>}
        <label htmlFor="mensaje" className="mt-5 block font-medium">
          Mensaje
        </label>
        <textarea id="mensaje" className="campo mt-2 resize-y leading-relaxed" rows={11} maxLength={8000} value={texto} readOnly={aprobado} onChange={(e) => setTexto(e.target.value)} />
        <p className="mt-2 text-[13px] text-gris">{quedan ? 'Completa los [COMPLETAR] antes de aprobarlo.' : 'Revísalo antes de aprobarlo.'}</p>
        <p role="status" className="mt-2 min-h-6 text-[14px] text-ok">{aviso}</p>
        {fallo && <p role="alert" className="text-alerta">{fallo}</p>}
        {aprobado && cliente.email && <ElegirCorreo id="correo-borrador" />}
        <div className="mt-2 flex flex-wrap justify-end gap-2">
          <button type="button" className="boton boton-discreto mr-auto" onClick={() => dialogo.current?.close()}>
            Cerrar
          </button>
          {aprobado ? (
            <>
              <button type="button" className="boton" onClick={copiar}>Copiar texto</button>
              {cliente.email && <EnlaceCorreo className="boton" para={cliente.email} asunto={asunto} texto={texto}>Abrir en el correo</EnlaceCorreo>}
              <button type="button" className="boton boton-lleno" onClick={() => { dialogo.current?.close(); marcarEnviado(expediente.id) }}>
                Ya lo he enviado
              </button>
            </>
          ) : (
            <button type="button" className="boton boton-lleno" disabled={!texto.trim() || quedan} onClick={() => aprobarBorrador(expediente.id, texto)}>
              Aprobar borrador
            </button>
          )}
        </div>
      </div>
    </dialog>
  )
}
