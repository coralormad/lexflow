const TRAZOS = {
  radar: 'M3 10a7 7 0 1 0 7-7M6.5 10A3.5 3.5 0 1 0 10 6.5M10 10l5-5',
  agenda: 'M4 5.5h12v11H4zM4 9h12M7.5 3.5v3.5M12.5 3.5v3.5',
  telefono: 'M4 4.5c0 6.5 5 11.5 11.5 11.5l1-3.2-3.4-1.6-1.6 1.6a9 9 0 0 1-4.3-4.3l1.6-1.6L7.2 3.5z',
  bandeja: 'M3.5 11 6 4.5h8l2.5 6.5v5h-13zM3.5 11H7l1 2h4l1-2h3.5',
  carpeta: 'M3.5 5.5h4.5l1.5 2h7v8.5h-13z',
  personas: 'M7.5 9.5a2.75 2.75 0 1 0 0-5.5 2.75 2.75 0 0 0 0 5.5ZM2.5 16c.3-2.8 2.2-4.3 5-4.3s4.7 1.5 5 4.3M13 4.3a2.6 2.6 0 0 1 0 5M14.5 12c1.8.5 2.8 1.9 3 4',
  documento: 'M5.5 3h6l3.5 3.5V17h-9.5zM11.5 3v3.5H15M8 10.5h4.5M8 13.5h4.5',
  buscar: 'M9 14.5a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11ZM13 13l4 4',
  mas: 'M10 4v12M4 10h12',
  correo: 'M3 5h14v10.5H3zM3.5 5.5 10 11l6.5-5.5',
  reloj: 'M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM10 6v4.2l2.8 1.8',
  duda: 'M10 3.5v13M6 16.5h8M4 6.5h12M4 6.5l-2 4.5h4zM16 6.5 14 11h4z',
  clip: 'm15.5 9-5.7 5.7a3.2 3.2 0 0 1-4.5-4.5l6-6a2.1 2.1 0 0 1 3 3l-5.8 5.8a1 1 0 0 1-1.5-1.5L12 6.5',
  tarea: 'M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM7 10.2l2.2 2.2L13.2 8',
  pausa: 'M6 3.5h8M6 16.5h8M7 3.5c0 3.5 6 4 6 6.5s-6 3-6 6.5M13 3.5c0 3.5-6 4-6 6.5s6 3 6 6.5',
  subir: 'M10 13V4M6.5 7.5 10 4l3.5 3.5M4 13v3.5h12V13',
  imprimir: 'M6 8V3.5h8V8M6 14H3.5V8h13v6H14M6 12h8v5H6z',
  editar: 'M4 16l.7-3.2L13 4.5l2.5 2.5-8.3 8.3zM11.5 6l2.5 2.5',
  salir: 'M8 4H4v12h4M8.5 10H17M13.5 6.5 17 10l-3.5 3.5',
  web: 'M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM3 10h14M10 3c-4.3 4-4.3 10 0 14M10 3c4.3 4 4.3 10 0 14',
  cerrar: 'M5 5l10 10M15 5 5 15',
  menu: 'M4 6h12M4 10h12M4 14h12',
  hecho: 'm4.5 10.5 3.7 3.7 7.3-8',
  volver: 'M16 10H4M8.5 5.5 4 10l4.5 4.5',
  nota: 'M4 4h12v8.5L12.5 16H4zM16 12.5h-3.5V16M7 8h6M7 11h3',
} as const

export type NombreIcono = keyof typeof TRAZOS

/** Acompaña siempre a un texto o a un botón con nombre: por sí solo no se anuncia. */
export const Icono = ({ nombre, className = '' }: { nombre: NombreIcono; className?: string }) => (
  <svg viewBox="0 0 20 20" aria-hidden="true" className={`icono ${className}`} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d={TRAZOS[nombre]} />
  </svg>
)
