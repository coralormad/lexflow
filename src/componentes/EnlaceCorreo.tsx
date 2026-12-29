import { useState, useSyncExternalStore, type ReactNode } from 'react'
import { enlaceCorreo, esServicio, SERVICIOS, type Correo, type Servicio } from '../dominio/correo'

const CLAVE = 'lexflow-correo'
const oyentes = new Set<() => void>()
let elegido: Servicio = 'gmail'
try {
  const guardado = localStorage.getItem(CLAVE)
  if (esServicio(guardado)) elegido = guardado
} catch {
  // Sin almacenamiento, la elección dura lo que dure la página.
}

function elegir(servicio: Servicio) {
  elegido = servicio
  try {
    localStorage.setItem(CLAVE, servicio)
  } catch {
    // Igual que arriba.
  }
  oyentes.forEach((avisar) => avisar())
}
const useServicio = () => useSyncExternalStore((avisar) => { oyentes.add(avisar); return () => { oyentes.delete(avisar) } }, () => elegido)

/** Abre el correo elegido con el mensaje preparado. LexFlow no envía nada. */
export function EnlaceCorreo({ para, asunto, texto, className, etiqueta, alAbrir, children }: Correo & { className?: string; etiqueta?: string; alAbrir?: () => void; children: ReactNode }) {
  const servicio = useServicio()
  const [aviso, setAviso] = useState('')
  const { href, pegar } = enlaceCorreo(servicio, { para, asunto, texto })
  const abrir = () => {
    alAbrir?.()
    if (!pegar) return setAviso('')
    navigator.clipboard.writeText(texto ?? '').then(
      () => setAviso('El texto es largo y no cabe en el enlace. Está copiado: pégalo en el correo.'),
      () => setAviso('El texto es largo y no cabe en el enlace. Cópialo y pégalo en el correo.'),
    )
  }
  return (
    <>
      <a className={className} href={href} aria-label={etiqueta} {...(servicio !== 'equipo' && { target: '_blank', rel: 'noreferrer' })} onClick={abrir}>{children}</a>
      {aviso && <span role="status" className="block w-full text-[14px] font-medium text-aviso">{aviso}</span>}
    </>
  )
}

/** Se recuerda en este navegador y vale para todos los correos. */
export function ElegirCorreo({ id }: { id: string }) {
  const servicio = useServicio()
  return (
    <p className="mt-2 text-[14px] text-gris">
      <label htmlFor={id}>Los correos se abren en</label>
      <select id={id} className="min-h-11 w-full cursor-pointer bg-transparent font-medium text-marino underline underline-offset-4" value={servicio} onChange={(e) => elegir(e.target.value as Servicio)}>
        {Object.entries(SERVICIOS).map(([valor, s]) => <option key={valor} value={valor}>{s.nombre}</option>)}
      </select>
    </p>
  )
}
