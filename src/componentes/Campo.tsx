import type { ComponentProps, ReactNode } from 'react'

interface Comun { id: string; etiqueta: string; error?: string; ayuda?: string; opcional?: boolean; ancho?: boolean }

function Envoltura({ id, etiqueta, error, ayuda, opcional, ancho, children }: Comun & { children: ReactNode }) {
  return (
    <div className={`min-w-0 ${ancho ? 'sm:col-span-2' : ''}`}>
      <label htmlFor={id} className="mb-1.5 block font-medium text-marino">
        {etiqueta}{opcional && <span className="font-normal text-gris"> (opcional)</span>}
      </label>
      {children}
      {error ? <p id={`${id}-nota`} className="mt-1.5 text-[14px] text-alerta">{error}</p> : ayuda && <p id={`${id}-nota`} className="mt-1.5 text-[14px] text-gris">{ayuda}</p>}
    </div>
  )
}

const atributos = ({ id, error, ayuda }: Comun) => ({
  id, name: id, 'aria-invalid': error ? true : undefined, 'aria-describedby': error || ayuda ? `${id}-nota` : undefined,
})

type Props<T extends 'input' | 'select' | 'textarea'> = Comun & Omit<ComponentProps<T>, 'id' | 'name'>

export function Campo({ id, etiqueta, error, ayuda, opcional, ancho, ...resto }: Props<'input'>) {
  const comun = { id, etiqueta, error, ayuda, opcional, ancho }
  return <Envoltura {...comun}><input className="campo" {...atributos(comun)} {...resto} /></Envoltura>
}

export function Selector({ id, etiqueta, error, ayuda, opcional, ancho, ...resto }: Props<'select'>) {
  const comun = { id, etiqueta, error, ayuda, opcional, ancho }
  return <Envoltura {...comun}><select className="campo" {...atributos(comun)} {...resto} /></Envoltura>
}

export function Texto({ id, etiqueta, error, ayuda, opcional, ancho, ...resto }: Props<'textarea'>) {
  const comun = { id, etiqueta, error, ayuda, opcional, ancho }
  return <Envoltura {...comun}><textarea className="campo" rows={4} {...atributos(comun)} {...resto} /></Envoltura>
}

/** Lleva el foco al primer campo con error, en el orden del formulario. */
export function enfocarError(formulario: HTMLFormElement, errores: object) {
  for (const campo of formulario.elements) {
    if (campo instanceof HTMLElement && campo.id in errores) return campo.focus()
  }
}
