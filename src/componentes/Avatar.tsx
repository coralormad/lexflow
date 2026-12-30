import { iniciales } from '../dominio/panel'

/** Decorativo: el nombre va siempre escrito al lado o como texto oculto. */
export const Avatar = ({ nombre, className = '' }: { nombre: string; className?: string }) => (
  <span aria-hidden="true" className={`avatar ${className}`}>{iniciales(nombre)}</span>
)
