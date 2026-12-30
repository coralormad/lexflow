import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { HOY } from './datos/demo'
import { enviarInvitacion, ErrorGoogle, type MotivoGoogle } from './datos/google'
import * as servidor from './datos/servidor'
import { Esqueleto } from './componentes/Esqueleto'
import { anadirDocumento, leerArchivo, type NuevoDocumento } from './dominio/archivos'
import { abrirExpediente } from './dominio/consulta'
import { actuacion, alternarTarea, clienteDeConsulta, editarExpediente, nuevoExpediente, type DatosExpediente } from './dominio/gestion'
import { alternarRequerido, anadirNovedad, type Novedad } from './dominio/novedades'
import { cumplirVencimiento } from './dominio/plazos'
import { revisarDato, type Decision } from './dominio/revision'
import type { Cliente, Expediente } from './dominio/tipos'

/** Confirma algo ya guardado. Con `deshacer`, el mismo cambio se puede repetir al revés. */
export interface Exito { id: number; texto: string; deshacer?: { que: 'tarea' | 'requerido'; expediente: string; id: string } }

/** Los guardados devuelven falso (o nulo) si no se han podido hacer; el motivo queda en `aviso`. */
interface Estado extends servidor.Datos {
  aviso: string
  exito: Exito | null
  cerrarExito: () => void
  /** Hay un cambio de camino al servidor. */
  guardando: boolean
  guardarCliente: (cliente: Cliente) => Promise<boolean>
  /** La nota, si la hay, queda en la cronología junto al cambio. */
  crearExpediente: (datos: DatosExpediente, nota?: string) => Promise<string | null>
  guardarExpediente: (id: string, datos: DatosExpediente, nota?: string) => Promise<boolean>
  anadir: (expediente: string, novedad: Novedad) => Promise<boolean>
  subirDocumento: (expediente: string, archivo: File, datos: NuevoDocumento) => Promise<boolean>
  /** Tarda: mientras tanto se puede seguir trabajando. */
  leerDocumento: (documento: string) => Promise<boolean>
  /** Crea el expediente y devuelve su id. */
  abrirConsulta: (id: string, nota?: string) => Promise<string | null>
  descartarConsulta: (id: string) => Promise<boolean>
  responderCita: (consulta: string, aceptar: boolean) => Promise<boolean>
  /** Pone la invitación de Google de acuerdo con la cita: la envía o la retira. */
  invitarCita: (consulta: string) => Promise<void>
  ultimaRevision: string | null
  /** Una tarea necesita `vence`: la fecha la elige el abogado. */
  aprobar: (expediente: string, documento: string, extraccion: string, cambios?: { valor?: string; vence?: string }) => void
  descartar: (expediente: string, documento: string, extraccion: string) => void
  deshacer: () => void
  aprobarBorrador: (expediente: string, texto: string) => void
  marcarEnviado: (expediente: string) => void
  alternarTarea: (expediente: string, tarea: string) => Promise<boolean>
  cumplirVencimiento: (expediente: string) => Promise<boolean>
  alternarRequerido: (expediente: string, requerido: string) => Promise<boolean>
}

const ANADIDO: Record<Novedad['tipo'], string> = { actuacion: 'Anotado en la cronología', tarea: 'Tarea creada', documento: 'Documento añadido a la lista' }

const conNota = (e: Expediente, nota?: string): Expediente => (nota ? { ...e, actuaciones: [actuacion(HOY, nota), ...e.actuaciones] } : e)

const Contexto = createContext<Estado | null>(null)

const AVISOS: Record<servidor.MotivoFallo, string> = {
  conflicto: 'Otra persona lo ha cambiado mientras tanto. Ya ves la última versión: revísala y repite el cambio.',
  repetido: 'No se ha guardado: ya existe una ficha con ese NIF.',
  ocupada: 'Ya hay otra cita confirmada a esa hora. Rechaza esta y propón otra por correo.',
  limite: 'Demasiados cambios seguidos. Espera un momento y repítelo.',
  otro: 'No se ha podido guardar. Comprueba la conexión y vuelve a intentarlo.',
  sin_clave: 'La lectura con IA no está activada en este despacho.',
  sin_texto: 'Este documento apenas tiene texto que comprobar: puede ser una imagen escaneada. Ábrelo y completa la ficha a mano.',
  largo: 'El documento es demasiado largo para leerlo de una vez. Sube por separado la parte que te interesa.',
  ilegible: 'No se ha podido abrir el PDF. Puede estar dañado o tener contraseña.',
  ia: 'La lectura con IA no ha respondido bien. Vuelve a intentarlo en unos minutos.',
}

const AVISOS_INVITACION: Partial<Record<MotivoGoogle, string>> = {
  caducado: 'La cita está guardada, pero la conexión con Google ha caducado. Conéctala en la Agenda y vuelve aquí.',
  sin_conexion: 'La cita está guardada, pero falta la conexión con Google. Conéctala en la Agenda y vuelve aquí.',
  sin_configurar: 'La cita está guardada, pero falta configurar Google en el servidor.',
  limite: 'La cita está guardada, pero Google no admite más invitaciones por ahora. Inténtalo más tarde.',
  tarde: 'La cita está guardada, pero Google no ha respondido a tiempo. Vuelve a intentarlo.',
  perdida: 'La invitación no está en la cuenta de Google conectada y no se ha podido retirar. Avisa al cliente por correo.',
}

const AVISOS_LECTURA: Partial<typeof AVISOS> = {
  conflicto: 'Este documento ya se ha leído.',
  limite: 'Se ha alcanzado el máximo de lecturas por hora. Inténtalo más tarde.',
  otro: 'No se ha podido leer el documento. Comprueba la conexión y vuelve a intentarlo.',
}

/** Carga los datos del despacho al entrar. Solo se monta con la sesión iniciada. */
export function ProveedorEstado({ children }: { children: ReactNode }) {
  const [datos, setDatos] = useState<servidor.Datos | null>(null)
  const [fallo, setFallo] = useState(false)
  const [aviso, setAviso] = useState('')
  const [exito, setExito] = useState<Exito | null>(null)
  const [guardando, setGuardando] = useState(false)
  const numero = useRef(0)
  const [previo, setPrevio] = useState<{ expediente: Expediente; clave: string } | null>(null)
  const ocupado = useRef(false)

  const cargar = useCallback(async () => {
    setFallo(false)
    try {
      setDatos(await servidor.cargar())
    } catch {
      setFallo(true)
    }
  }, [])
  useEffect(() => void cargar(), [cargar])

  const valor = useMemo<Estado | null>(() => {
    if (!datos) return null
    const { clientes, expedientes, consultas } = datos

    /** Primero se guarda y después se muestra. Un segundo clic mientras tanto no repite la operación. */
    const operar = async (accion: () => Promise<servidor.Datos>, hecho?: Omit<Exito, 'id'>) => {
      if (ocupado.current) return false
      ocupado.current = true
      setGuardando(true)
      setAviso('')
      setExito(null)
      try {
        setDatos(await accion())
        if (hecho) setExito({ ...hecho, id: ++numero.current })
        return true
      } catch (e) {
        const motivo = e instanceof servidor.Fallo ? e.motivo : 'otro'
        setAviso(AVISOS[motivo])
        if (motivo === 'conflicto') {
          setPrevio(null)
          await cargar()
        }
        return false
      } finally {
        ocupado.current = false
        setGuardando(false)
      }
    }

    const cambiar = (id: string, cambio: (e: Expediente) => Expediente | Promise<Expediente>, exito?: Omit<Exito, 'id'>) =>
      operar(async () => {
        const nuevo = await cambio(expedientes.find((e) => e.id === id)!)
        const guardado = { ...nuevo, ...(await servidor.guardarExpediente(nuevo)) }
        return { ...datos, expedientes: expedientes.map((e) => (e.id === id ? guardado : e)) }
      }, exito)

    const revisar = async (id: string, doc: string, ext: string, decision: Decision) => {
      const antes = expedientes.find((e) => e.id === id)
      const hecho = await cambiar(id, (e) => revisarDato(e, doc, ext, decision, HOY))
      if (hecho && antes) setPrevio({ expediente: antes, clave: `${id}/${doc}/${ext}` })
    }

    const modificar = async (id: string, cambio: (e: Expediente) => Expediente | Promise<Expediente>, exito?: string | Omit<Exito, 'id'>) => {
      const hecho = await cambiar(id, cambio, typeof exito === 'string' ? { texto: exito } : exito)
      if (hecho) setPrevio(null)
      return hecho
    }

    return {
      ...datos,
      aviso,
      exito,
      cerrarExito: () => setExito(null),
      guardando,
      guardarCliente: async (cliente) => {
        const hecho = await operar(async () => {
          await servidor.guardarCliente(cliente)
          const existe = clientes.some((c) => c.id === cliente.id)
          return {
            ...datos,
            clientes: existe ? clientes.map((c) => (c.id === cliente.id ? cliente : c)) : [...clientes, cliente],
            expedientes: expedientes.map((e) => (e.cliente.id === cliente.id ? { ...e, cliente } : e)),
          }
        }, { texto: 'Cliente guardado' })
        if (hecho) setPrevio(null)
        return hecho
      },
      crearExpediente: async (d, nota) => {
        const nuevo = conNota(nuevoExpediente(d, HOY), nota)
        const hecho = await operar(async () => ({ ...datos, expedientes: [...expedientes, { ...nuevo, ...(await servidor.guardarExpediente(nuevo)) }] }), { texto: 'Expediente creado' })
        return hecho ? nuevo.id : null
      },
      guardarExpediente: (id, d, nota) => modificar(id, (e) => conNota(editarExpediente(e, d, HOY), nota), 'Cambios guardados'),
      anadir: (id, novedad) => modificar(id, (e) => anadirNovedad(e, novedad, HOY), ANADIDO[novedad.tipo]),
      subirDocumento: (id, archivo, d) =>
        modificar(id, async (e) => {
          const leido = leerArchivo(archivo)
          if ('error' in leido) throw new Error(leido.error)
          const doc = crypto.randomUUID()
          const ruta = `${datos.despacho}/${id}/${doc}.${leido.extension}`
          await servidor.subirArchivo(ruta, archivo, leido.mime)
          return anadirDocumento(e, d, { id: doc, ruta, mime: leido.mime, tamano: archivo.size }, HOY)
        }, 'Archivo guardado en el expediente'),
      leerDocumento: async (documento) => {
        setAviso('')
        let motivo: servidor.MotivoFallo | null = null
        try {
          await servidor.leerDocumento(documento)
        } catch (e) {
          motivo = e instanceof servidor.Fallo ? e.motivo : 'otro'
        }
        // Si se está guardando otra cosa, espera para no mostrar datos antiguos.
        while (ocupado.current) await new Promise((seguir) => setTimeout(seguir, 100))
        if (motivo && motivo !== 'conflicto') {
          setAviso(AVISOS_LECTURA[motivo] ?? AVISOS[motivo])
          return false
        }
        setPrevio(null)
        const cargado = await operar(servidor.cargar)
        if (motivo) setAviso(AVISOS_LECTURA[motivo]!)
        return cargado
      },
      abrirConsulta: async (id, nota) => {
        const c = consultas.find((x) => x.id === id)
        if (!c) return null
        const { cliente, existia } = clienteDeConsulta(c, clientes)
        const nuevo = conNota(abrirExpediente(c, cliente, HOY, datos.usuario ?? ''), nota)
        const hecho = await operar(async () => ({
          ...datos,
          expedientes: [...expedientes, { ...nuevo, ...(await servidor.guardarExpediente(nuevo, existia ? null : cliente, id)) }],
          clientes: existia ? clientes : [...clientes, cliente],
          consultas: consultas.filter((x) => x.id !== id),
        }), { texto: 'Expediente abierto' })
        return hecho ? nuevo.id : null
      },
      descartarConsulta: (id) =>
        operar(async () => {
          await servidor.archivarConsulta(id)
          return { ...datos, consultas: consultas.filter((c) => c.id !== id) }
        }, { texto: 'Consulta archivada' }),
      responderCita: (id, aceptar) =>
        operar(async () => {
          await servidor.responderCita(id, aceptar)
          return { ...datos, consultas: consultas.map((c) => (c.id === id && c.cita ? { ...c, cita: { ...c.cita, estado: aceptar ? 'confirmada' : 'rechazada' } } : c)) }
        }, { texto: aceptar ? 'Cita confirmada' : 'Cita rechazada' }),
      invitarCita: async (id) => {
        setAviso('')
        let invitada: boolean | null = null
        let motivo: MotivoGoogle | null = null
        try {
          invitada = await enviarInvitacion(id)
        } catch (e) {
          motivo = e instanceof ErrorGoogle ? e.motivo : 'otro'
          if (motivo === 'perdida') invitada = false
        }
        while (ocupado.current) await new Promise((seguir) => setTimeout(seguir, 100))
        if (invitada !== null) setDatos((d) => d && { ...d, consultas: d.consultas.map((c) => (c.id === id && c.cita ? { ...c, cita: { ...c.cita, invitada } } : c)) })
        if (motivo) setAviso(AVISOS_INVITACION[motivo] ?? 'La cita está guardada, pero no se ha podido avisar con Google. Vuelve a intentarlo.')
      },
      ultimaRevision: previo?.clave ?? null,
      aprobar: (e, d, x, cambios) => void revisar(e, d, x, { estado: 'aprobada', ...cambios }),
      descartar: (e, d, x) => void revisar(e, d, x, { estado: 'descartada' }),
      // La cronología no se borra: si hubo un cambio, se anota que se ha deshecho.
      deshacer: () => {
        if (!previo) return
        const { expediente } = previo
        void modificar(expediente.id, (actual) => ({
          ...expediente,
          version: actual.version,
          actuaciones: actual.actuaciones.length > expediente.actuaciones.length ? [actuacion(HOY, 'Se ha deshecho el último cambio'), ...actual.actuaciones] : actual.actuaciones,
        }))
      },
      alternarTarea: (id, tarea) => {
        const t = expedientes.find((e) => e.id === id)?.tareas.find((x) => x.id === tarea)
        return modificar(id, (e) => alternarTarea(e, tarea, HOY), t?.hecha
          ? 'La tarea vuelve a estar pendiente'
          : { texto: `Tarea hecha: ${t?.titulo ?? ''}`, deshacer: { que: 'tarea', expediente: id, id: tarea } })
      },
      cumplirVencimiento: (id) => modificar(id, (e) => cumplirVencimiento(e, HOY), 'Vencimiento cumplido y anotado en la cronología'),
      alternarRequerido: (id, requerido) => {
        const r = expedientes.find((e) => e.id === id)?.requeridos.find((x) => x.id === requerido)
        return modificar(id, (e) => alternarRequerido(e, requerido, HOY), r?.recibido
          ? 'El documento vuelve a estar pendiente'
          : { texto: `Documento recibido: ${r?.nombre ?? ''}`, deshacer: { que: 'requerido', expediente: id, id: requerido } })
      },
      aprobarBorrador: (id, texto) => void modificar(id, (e) => (e.borrador ? { ...e, borrador: { ...e.borrador, texto, aprobado: true } } : e), 'Borrador aprobado'),
      marcarEnviado: (id) =>
        void modificar(id, (e) => ({
          ...e,
          requeridos: e.requeridos.map((r) => (r.recibido ? r : { ...r, solicitadoEl: HOY })),
          actuaciones: [actuacion(HOY, `Documentación solicitada a ${e.cliente.contacto}`), ...e.actuaciones],
        }), 'Envío registrado en la cronología'),
    }
  }, [datos, aviso, exito, guardando, previo, cargar])

  if (!valor) {
    if (!fallo) return <Esqueleto />
    return (
      <div className="contenedor grid min-h-dvh place-content-center text-center" role="alert">
        <h1 className="text-[32px] leading-tight">No se han podido cargar los datos</h1>
        <p className="mt-3">Comprueba la conexión y vuelve a intentarlo.</p>
        <button type="button" className="boton boton-lleno mx-auto mt-6" onClick={() => void cargar()}>Reintentar</button>
      </div>
    )
  }
  return <Contexto value={valor}>{children}</Contexto>
}

export function useEstado() {
  const estado = useContext(Contexto)
  if (!estado) throw new Error('useEstado necesita ProveedorEstado')
  return estado
}
