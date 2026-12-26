import { useRef, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router'
import { Campo } from '../componentes/Campo'
import { entrar, useSesion } from '../sesion'

export function Acceso() {
  const usuario = useSesion()
  const { state } = useLocation()
  const [error, setError] = useState('')
  const [entrando, setEntrando] = useState(false)
  const formulario = useRef<HTMLFormElement>(null)
  if (usuario) return <Navigate to={(state as { desde?: string } | null)?.desde ?? '/radar'} replace />

  const campo = (id: string) => formulario.current?.elements.namedItem(id) as HTMLInputElement
  const enviar = async () => {
    if (entrando) return
    const correo = campo('correo')
    const clave = campo('clave')
    const vacio = [correo, clave].find((c) => !c.value.trim())
    if (vacio) {
      setError(vacio === correo ? 'Escribe tu correo' : 'Escribe tu contraseña')
      return vacio.focus()
    }
    setEntrando(true)
    const fallo = await entrar(correo.value.trim(), clave.value)
    setEntrando(false)
    if (!fallo) return
    setError(fallo)
    clave.select()
  }

  return (
    <div className="marco grid min-h-dvh gap-3 bg-papel py-3 lg:grid-cols-2">
      <main className="mx-auto flex w-full max-w-[440px] flex-col justify-center px-2 py-12">
        <Link to="/" className="enlace self-start py-1">Volver a la web</Link>
        <h1 className="mt-8 text-[clamp(38px,4vw,54px)] leading-[1.1] tracking-[-0.02em]">Acceso del despacho</h1>
        <form ref={formulario} noValidate className="mt-8 space-y-5" onSubmit={(ev) => { ev.preventDefault(); void enviar() }}>
          <Campo id="correo" etiqueta="Correo" type="email" autoComplete="username" onChange={() => setError('')} />
          <Campo id="clave" etiqueta="Contraseña" type="password" autoComplete="current-password" onChange={() => setError('')} />
          <p role="alert" className="min-h-6 text-alerta">{error}</p>
          <button type="submit" className="boton boton-lleno boton-grande w-full">{entrando ? 'Entrando…' : 'Entrar'}</button>
        </form>
        <p className="mt-10 border-t border-marino/30 pt-5">Solo para el equipo del despacho. Es una demostración con datos ficticios: no introduzcas datos de personas reales.</p>
      </main>
      <img src="/fotos/balanza.webp" alt="" width={1344} height={2016} className="hidden h-[calc(100dvh-24px)] w-full rounded-bloque object-cover lg:block" />
    </div>
  )
}
