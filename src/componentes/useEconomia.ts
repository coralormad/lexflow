import { useCallback, useEffect, useRef, useState } from 'react'
import { autoria, cargarEconomia, FalloEconomia, type MotivoEconomia } from '../datos/economia'
import type { Economia } from '../dominio/economia'

const AVISOS: Record<MotivoEconomia, string> = {
  sin_instalar: 'La base de datos todavía no tiene el módulo de horas y minutas.',
  conflicto: 'Los datos han cambiado mientras tanto. Ya ves la última versión: revísala y repítelo.',
  permiso: 'Tu perfil no permite hacer esto. Pídeselo a un socio o a administración.',
  otro: 'No se ha podido completar. Comprueba la conexión y vuelve a intentarlo.',
}
const motivoDe = (e: unknown): MotivoEconomia => (e instanceof FalloEconomia ? e.motivo : 'otro')

/** Se carga aparte del resto: si falla, los expedientes siguen funcionando. */
export function useEconomia() {
  const [datos, setDatos] = useState<Economia | null>(null)
  const [fallo, setFallo] = useState<MotivoEconomia | null>(null)
  const [aviso, setAviso] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const enCurso = useRef(false)

  const cargar = useCallback(async () => {
    try {
      setDatos(await cargarEconomia())
      setFallo(null)
    } catch (e) {
      setFallo(motivoDe(e))
    }
  }, [])
  useEffect(() => void cargar(), [cargar])

  /** Guarda y vuelve a leer: los importes que se ven son siempre los de la base de datos. */
  const hacer = async <T,>(accion: () => Promise<T>): Promise<{ valor: T } | null> => {
    if (enCurso.current) return null
    enCurso.current = true
    setOcupado(true)
    setAviso('')
    try {
      const valor = await accion()
      await cargar()
      return { valor }
    } catch (e) {
      const motivo = motivoDe(e)
      if (motivo === 'conflicto') await cargar()
      setAviso(AVISOS[motivo])
      return null
    } finally {
      enCurso.current = false
      setOcupado(false)
    }
  }
  return { datos, fallo, textoFallo: fallo ? AVISOS[fallo] : '', aviso, ocupado, hacer, cargar }
}
export type UsoEconomia = ReturnType<typeof useEconomia>

/** Nombre de quien anotó cada línea. Si no se puede saber, la cronología se ve igual que antes. */
export function useAutoria(expediente: string | undefined, lineas: number) {
  const [autores, setAutores] = useState<Record<string, string>>({})
  useEffect(() => {
    if (!expediente) return
    let vigente = true
    autoria(expediente).then((a) => { if (vigente) setAutores(a) }, () => {})
    return () => { vigente = false }
  }, [expediente, lineas])
  return autores
}
