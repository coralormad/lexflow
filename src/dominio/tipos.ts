export type CampoFicha = 'cuantia' | 'organo' | 'contrario' | 'procurador' | 'fechaLimite'

/** Valores normalizados: importes como "42800.00" y fechas como "2027-02-12". */
export type Ficha = Record<CampoFicha, string | null>

export type EstadoRevision = 'pendiente' | 'aprobada' | 'descartada'

export interface Extraccion {
  id: string
  campo: CampoFicha | 'tarea'
  valor: string
  cita: string
  estado: EstadoRevision
}

export interface Documento {
  id: string
  titulo: string
  tipo: string
  fecha: string
  /** Una lista de párrafos por página. Vacío si aún no se ha leído. */
  paginas: string[][]
  extracciones: Extraccion[]
  /** Lugar en el almacén privado. Nulo en los documentos de ejemplo sin archivo. */
  ruta: string | null
  mime: string | null
  tamano: number | null
}

export interface DocumentoRequerido {
  id: string
  nombre: string
  recibido: boolean
  solicitadoEl: string | null
}

export interface Tarea {
  id: string
  titulo: string
  vence: string
  hecha: boolean
}

export interface Actuacion {
  id: string
  fecha: string
  texto: string
}

/** Los datos opcionales sin rellenar son cadenas vacías. */
export interface Cliente {
  id: string
  tipo: 'persona' | 'empresa'
  nombre: string
  nif: string
  contacto: string
  email: string
  telefono: string
  notas: string
}

export interface Expediente {
  id: string
  /** La asigna la base de datos al crearlo. */
  referencia: string
  /** 0 si todavía no se ha guardado. */
  version: number
  titulo: string
  cliente: Cliente
  materia: string
  fase: string
  estado: 'abierto' | 'cerrado'
  responsable: string
  ficha: Ficha
  asuntoVencimiento: string | null
  requeridos: DocumentoRequerido[]
  documentos: Documento[]
  tareas: Tarea[]
  actuaciones: Actuacion[]
  borrador: { asunto: string; texto: string; aprobado: boolean } | null
}
