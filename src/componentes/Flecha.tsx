/** Indica que algo lleva a otro sitio. Hacia abajo, a otra parte de la misma página. */
export const Flecha = ({ abajo = false }: { abajo?: boolean }) => (
  <svg viewBox="0 0 16 16" aria-hidden="true" className={`flecha ${abajo ? 'flecha-abajo' : ''}`} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d={abajo ? 'M8 3v10M4 9l4 4 4-4' : 'M3 8h10M9 4l4 4-4 4'} />
  </svg>
)
