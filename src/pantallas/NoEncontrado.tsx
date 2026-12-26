import { Link } from 'react-router'

export function NoEncontrado() {
  return (
    <div className="contenedor py-16">
      <h1 className="text-[40px] leading-tight">No encontramos esta página</h1>
      <p className="mt-3">Puede que el enlace esté incompleto o que el expediente ya no exista.</p>
      <Link to="/radar" className="boton mt-6">Volver al Radar</Link>
    </div>
  )
}
