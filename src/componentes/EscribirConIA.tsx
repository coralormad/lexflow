import { useEffect, useRef, useState } from 'react'
import { CORREO_IA_ACTIVO, escribirCorreo, Fallo, type MotivoFallo } from '../datos/servidor'
import type { Texto as Correo } from '../dominio/plantillas'
import { componerCorreo } from '../dominio/redaccion'
import type { Expediente } from '../dominio/tipos'
import { Texto } from './Campo'

const FALLOS: Partial<Record<MotivoFallo, string>> = {
  sin_clave: 'La IA no está activada en este despacho.',
  limite: 'Se ha alcanzado el máximo de usos de la IA por hora. Inténtalo más tarde.',
  ia: 'La IA no ha respondido bien. Tu texto no ha cambiado. Vuelve a intentarlo.',
}

interface Resultado { previo: Correo; escrito: Correo; quitados: string[]; nombres: string[] }

/** Propone el texto; no lo guarda ni lo envía. Lo que no consta en el expediente se sustituye por un hueco. */
export function EscribirConIA({ expediente: e, proposito, actual, asuntoFijo, alEscribir }: { expediente: Expediente; proposito: string; actual: Correo; asuntoFijo?: boolean; alEscribir: (c: Correo) => void }) {
  const [indicacion, setIndicacion] = useState('')
  const [escribiendo, setEscribiendo] = useState(false)
  const [fallo, setFallo] = useState('')
  const [resultado, setResultado] = useState<Resultado | null>(null)
  const visible = useRef(true)
  useEffect(() => {
    visible.current = true
    return () => { visible.current = false }
  }, [])
  if (!CORREO_IA_ACTIVO) return null

  const escribir = async () => {
    if (escribiendo) return
    setEscribiendo(true)
    setFallo('')
    setResultado(null)
    try {
      const propuesta = await escribirCorreo(e.id, { proposito, indicacion, actual: `${actual.asunto}\n\n${actual.cuerpo}` })
      if (!visible.current) return
      const { correo, quitados, nombres } = componerCorreo(e, asuntoFijo ? { ...propuesta, asunto: actual.asunto } : propuesta, indicacion, actual.asunto, actual.cuerpo)
      alEscribir(correo)
      setResultado({ previo: actual, escrito: correo, quitados, nombres })
    } catch (error) {
      if (visible.current) setFallo((error instanceof Fallo && FALLOS[error.motivo]) || 'No se ha podido escribir. Tu texto no ha cambiado. Comprueba la conexión y vuelve a intentarlo.')
    }
    if (visible.current) setEscribiendo(false)
  }
  const sinTocar = resultado && resultado.escrito.asunto === actual.asunto && resultado.escrito.cuerpo === actual.cuerpo

  return (
    <div className="rounded-bloque bg-papel p-4 sm:p-5">
      <Texto id="indicacion" etiqueta="Qué quieres decirle" opcional rows={2} maxLength={1000} value={indicacion} readOnly={escribiendo} placeholder="Ejemplo: que venga el martes con el contrato" onChange={(ev) => setIndicacion(ev.target.value)} />
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" className="boton boton-lleno" aria-disabled={escribiendo} onClick={() => void escribir()}>{escribiendo ? 'Escribiendo…' : 'Escribir con IA'}</button>
        {sinTocar && <button type="button" className="boton boton-discreto" onClick={() => { alEscribir(resultado.previo); setResultado(null) }}>Volver al texto anterior</button>}
      </div>
      <div role="status">
        {escribiendo && <p className="mt-3">Puede tardar unos segundos. El texto actual no cambia hasta que termine.</p>}
        {resultado && (
          <div className="mt-3 space-y-2 wrap-anywhere">
            <p className="font-medium text-ok">Texto escrito con IA. Léelo entero antes de usarlo.</p>
            {resultado.quitados.length > 0 && <p className="text-aviso">No constan en el expediente y se han quitado: {resultado.quitados.map((q) => `«${q}»`).join(', ')}. Busca [COMPLETAR].</p>}
            {resultado.nombres.length > 0 && <p className="text-aviso">Comprueba estos nombres, que no constan: {resultado.nombres.join(', ')}.</p>}
          </div>
        )}
      </div>
      {fallo && <p role="alert" className="mt-3 text-alerta">{fallo}</p>}
      <p className="mt-3 text-[13px] text-gris">Se envían a Anthropic lo que escribas aquí, el texto actual y los datos del expediente. No van el NIF, el teléfono, el correo, las notas internas ni el relato del cliente.</p>
    </div>
  )
}
