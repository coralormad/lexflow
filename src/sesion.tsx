import { useEffect, useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { supabase } from './datos/servidor'
import { ProveedorEstado } from './estado'

/** Id del usuario, nulo sin sesión e indefinido mientras se comprueba. */
export function useSesion() {
  const [usuario, setUsuario] = useState<string | null>()
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_evento, sesion) => setUsuario(sesion?.user.id ?? null))
    return () => data.subscription.unsubscribe()
  }, [])
  return usuario
}

/** Devuelve el mensaje de error, o nulo si ha entrado. */
export async function entrar(email: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (!error) return null
  if (error.code === 'invalid_credentials') return 'El correo o la contraseña no son correctos'
  if (error.code === 'email_not_confirmed') return 'Este usuario está sin confirmar. Hay que confirmarlo en Supabase.'
  if (error.status === 429) return 'Demasiados intentos. Espera unos minutos.'
  if (error.status) return `Supabase no ha permitido el acceso (${error.code ?? error.status}).`
  return 'No se ha podido entrar. Comprueba la conexión y vuelve a intentarlo.'
}

export const salir = () => void supabase.auth.signOut({ scope: 'local' })

/** Sin sesión lleva al acceso y recuerda la página que se quería abrir. */
export function RequiereSesion() {
  const usuario = useSesion()
  const { pathname, search } = useLocation()
  if (usuario === undefined) return null
  if (!usuario) return <Navigate to="/acceso" replace state={{ desde: pathname + search }} />
  return <ProveedorEstado key={usuario}><Outlet /></ProveedorEstado>
}
