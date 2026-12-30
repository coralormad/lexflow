import type { KeyboardEvent } from 'react'

/** Flechas arriba y abajo entre el buscador y sus resultados. */
export function moverFoco(ev: KeyboardEvent<HTMLElement>, paradas = 'input, a') {
  if (ev.key !== 'ArrowDown' && ev.key !== 'ArrowUp') return
  const lista = [...ev.currentTarget.querySelectorAll<HTMLElement>(paradas)]
  const destino = lista[lista.indexOf(document.activeElement as HTMLElement) + (ev.key === 'ArrowDown' ? 1 : -1)]
  if (!destino) return
  ev.preventDefault()
  destino.focus()
}
