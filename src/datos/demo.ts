import type { Consulta } from '../dominio/consulta'
import type { Cliente, Expediente } from '../dominio/tipos'

/** Todo es ficticio. La fecha es fija para que la demostración no cambie con los días. */
export const HOY = '2027-02-08'

export const EQUIPO = ['Clara Montalbán', 'Tomás Rueda']

const sinFicha = { cuantia: null, organo: null, contrario: null, procurador: null, fechaLimite: null }

const sinArchivo = { ruta: null, mime: null, tamano: null }

export const CONSULTAS: Consulta[] = [
  {
    id: 'c1',
    fecha: '2027-02-07',
    asunto: 'denuncia',
    respuestas: { peligro: 'No', hecho: 'Una estafa o un engaño', cuando: 'En los últimos días', autor: 'Lo sospecho', denunciado: 'Todavía no' },
    relato: 'Pagué 1.850 euros por el alquiler de un piso que vi en internet. Cuando fui a recoger las llaves, el piso no estaba en alquiler y el anunciante dejó de responder.',
    tiene: ['mensajes', 'pagos'],
    nombre: 'Nerea Costa Lling',
    email: 'nerea.costa@example.com',
    cita: null,
  },
]

export const CLIENTES: Cliente[] = [
  { id: 'talleres', tipo: 'empresa', nombre: 'Talleres Norte Vega, S.L.', nif: 'B00000001', contacto: 'Marta Vega', email: 'marta.vega@example.com', telefono: '600 000 101', notas: '' },
  { id: 'lucia', tipo: 'persona', nombre: 'Lucía Ferrer Montes', nif: '00000002X', contacto: 'Lucía Ferrer', email: 'lucia.ferrer@example.com', telefono: '600 000 102', notas: '' },
  { id: 'andres', tipo: 'persona', nombre: 'Andrés Ibarra Soler', nif: '00000003X', contacto: 'Andrés Ibarra', email: 'andres.ibarra@example.com', telefono: '600 000 103', notas: '' },
  { id: 'puertasur', tipo: 'empresa', nombre: 'Inmobiliaria Puerta Sur, S.L.', nif: 'B00000004', contacto: 'Óscar Llanos', email: 'oscar.llanos@example.com', telefono: '600 000 104', notas: '' },
]

export const EXPEDIENTES: Expediente[] = [
  {
    id: '2026-0012',
    referencia: '2026/0012',
    version: 1,
    titulo: 'Reclamación contractual',
    cliente: CLIENTES[0]!,
    materia: 'Civil',
    fase: 'Primera instancia',
    estado: 'abierto',
    responsable: 'Clara Montalbán',
    ficha: {
      cuantia: '48200.00',
      organo: 'Tribunal de Instancia de Villaclara del Río, Sección Civil, Plaza n.º 2',
      contrario: 'Suministros Arcón, S.L.',
      procurador: null,
      fechaLimite: '2027-02-12',
    },
    asuntoVencimiento: 'Aportar documentación bancaria',
    requeridos: [
      { id: 'r1', nombre: 'Certificados bancarios de 2025', recibido: false, solicitadoEl: null },
      { id: 'r2', nombre: 'Contrato de suministro', recibido: true, solicitadoEl: '2026-10-02' },
      { id: 'r3', nombre: 'Facturas impagadas', recibido: true, solicitadoEl: '2026-10-02' },
    ],
    documentos: [
      {
        id: 'd1',
        titulo: 'Diligencia de ordenación',
        tipo: 'Notificación judicial',
        fecha: '2027-01-29',
        ...sinArchivo,
        paginas: [
          [
            'TRIBUNAL DE INSTANCIA DE VILLACLARA DEL RÍO',
            'Sección Civil, Plaza n.º 2',
            'Procedimiento ordinario 118/2026',
            'DILIGENCIA DE ORDENACIÓN',
            'En Villaclara del Río, a 29 de enero de 2027.',
            'El anterior escrito, presentado por la representación de Talleres Norte Vega, S.L., únase a los autos de su razón.',
            'Se requiere a la parte actora para que aporte los certificados bancarios acreditativos de los pagos realizados durante el ejercicio 2025, mencionados en su escrito y no acompañados al mismo.',
            'Dicha documentación deberá presentarse en el plazo de diez días, que finaliza el 12 de febrero de 2027.',
          ],
          [
            'Se hace constar que el procedimiento se sigue contra Suministros Arcón, S.L., en reclamación de cantidad.',
            'La cuantía del procedimiento queda fijada en 42.800,00 euros, conforme al decreto de admisión de la demanda.',
            'Notifíquese esta resolución a las partes, haciéndoles saber que contra la misma cabe recurso de reposición.',
            'Así lo acuerdo y firmo. Letrado de la Administración de Justicia.',
          ],
        ],
        extracciones: [
          { id: 'x1', campo: 'cuantia', valor: '42800.00', cita: 'queda fijada en 42.800,00 euros', estado: 'pendiente' },
          { id: 'x2', campo: 'fechaLimite', valor: '2027-02-12', cita: 'finaliza el 12 de febrero de 2027', estado: 'pendiente' },
          { id: 'x3', campo: 'tarea', valor: 'Aportar certificados bancarios de 2025', cita: 'aporte los certificados bancarios acreditativos de los pagos realizados durante el ejercicio 2025', estado: 'pendiente' },
          { id: 'x4', campo: 'contrario', valor: 'Suministros Arcón, S.L.', cita: 'se sigue contra Suministros Arcón, S.L.', estado: 'pendiente' },
          { id: 'x5', campo: 'procurador', valor: 'Elena Robledo', cita: 'representada por la procuradora Elena Robledo', estado: 'pendiente' },
        ],
      },
      { id: 'd2', titulo: 'Demanda', tipo: 'Escrito', fecha: '2026-11-16', paginas: [], extracciones: [], ...sinArchivo },
      { id: 'd3', titulo: 'Contrato de suministro', tipo: 'Contrato', fecha: '2026-10-06', paginas: [], extracciones: [], ...sinArchivo },
    ],
    tareas: [{ id: 't1', titulo: 'Preparar escrito de aportación', vence: '2027-02-11', hecha: false }],
    actuaciones: [
      { id: 'a1', fecha: '2027-01-29', texto: 'Notificación recibida: diligencia de ordenación' },
      { id: 'a2', fecha: '2026-12-03', texto: 'Demanda admitida a trámite' },
      { id: 'a3', fecha: '2026-11-16', texto: 'Demanda presentada' },
      { id: 'a4', fecha: '2026-10-06', texto: 'El cliente entrega contrato y facturas' },
    ],
    borrador: {
      asunto: 'Documentación necesaria para su expediente 2026/0012',
      texto:
        'Estimada Marta:\n\nEl tribunal nos ha pedido los certificados bancarios que acreditan los pagos realizados durante 2025. Debemos presentarlos, como máximo, el viernes 12 de febrero.\n\n¿Podría enviárnoslos antes del miércoles 10? Su banco puede emitirlos desde la oficina o la banca electrónica.\n\nSi tiene alguna dificultad para conseguirlos, avísenos cuanto antes.\n\nUn saludo,\nClara Montalbán',
      aprobado: false,
    },
  },
  {
    id: '2026-0031',
    referencia: '2026/0031',
    version: 1,
    titulo: 'Impugnación de despido',
    cliente: CLIENTES[1]!,
    materia: 'Laboral',
    fase: 'Conciliación',
    estado: 'abierto',
    responsable: 'Clara Montalbán',
    ficha: { ...sinFicha, contrario: 'Hostelería Bahía Alta, S.A.', cuantia: '18640.00' },
    asuntoVencimiento: null,
    requeridos: [{ id: 'r1', nombre: 'Últimas doce nóminas', recibido: false, solicitadoEl: '2027-01-25' }],
    documentos: [{ id: 'd1', titulo: 'Carta de despido', tipo: 'Comunicación', fecha: '2027-01-18', paginas: [], extracciones: [], ...sinArchivo }],
    tareas: [{ id: 't1', titulo: 'Calcular la indemnización', vence: '2027-02-04', hecha: false }],
    actuaciones: [
      { id: 'a5', fecha: '2027-01-25', texto: 'Nóminas solicitadas a la clienta' },
      { id: 'a6', fecha: '2027-01-20', texto: 'Primera reunión con la clienta' },
    ],
    borrador: null,
  },
  {
    id: '2025-0147',
    referencia: '2025/0147',
    version: 1,
    titulo: 'Partición de herencia',
    cliente: CLIENTES[2]!,
    materia: 'Sucesiones',
    fase: 'Negociación',
    estado: 'abierto',
    responsable: 'Tomás Rueda',
    ficha: { ...sinFicha, cuantia: '312000.00' },
    asuntoVencimiento: null,
    requeridos: [],
    documentos: [{ id: 'd1', titulo: 'Inventario de bienes', tipo: 'Informe', fecha: '2026-12-14', paginas: [], extracciones: [], ...sinArchivo }],
    tareas: [],
    actuaciones: [
      { id: 'a7', fecha: '2026-12-22', texto: 'Propuesta de reparto enviada a los coherederos' },
      { id: 'a8', fecha: '2026-12-14', texto: 'Inventario de bienes terminado' },
    ],
    borrador: null,
  },
  {
    id: '2026-0044',
    referencia: '2026/0044',
    version: 1,
    titulo: 'Contrato de arrendamiento',
    cliente: CLIENTES[3]!,
    materia: 'Civil',
    fase: 'Redacción',
    estado: 'abierto',
    responsable: 'Tomás Rueda',
    ficha: { ...sinFicha, fechaLimite: '2027-03-05' },
    asuntoVencimiento: 'Firma del contrato',
    requeridos: [{ id: 'r1', nombre: 'Nota simple', recibido: true, solicitadoEl: '2027-01-14' }],
    documentos: [],
    tareas: [{ id: 't1', titulo: 'Revisar cláusula de fianza', vence: '2027-02-19', hecha: false }],
    actuaciones: [{ id: 'a9', fecha: '2027-02-03', texto: 'Segundo borrador enviado al cliente' }],
    borrador: null,
  },
]

/** Horas y gastos de ejemplo. `minuta` indica que se emite al instalar. */
export const HORAS = [
  { referencia: '2025/0147', fecha: '2026-12-10', minutos: 240, concepto: 'Inventario de bienes', precio: 95, facturable: true, minuta: true },
  { referencia: '2025/0147', fecha: '2026-12-21', minutos: 120, concepto: 'Propuesta de reparto', precio: 95, facturable: true, minuta: true },
  { referencia: '2026/0012', fecha: '2026-11-12', minutos: 330, concepto: 'Redacción de la demanda', precio: 90, facturable: true, minuta: false },
  { referencia: '2026/0012', fecha: '2027-01-29', minutos: 30, concepto: 'Estudio de la diligencia de ordenación', precio: 90, facturable: true, minuta: false },
  { referencia: '2026/0031', fecha: '2027-01-20', minutos: 60, concepto: 'Primera reunión', precio: 90, facturable: false, minuta: false },
]
export const GASTOS = [
  { referencia: '2025/0147', fecha: '2026-12-11', concepto: 'Notas simples del registro', importe: 27.3, suplido: true, minuta: true },
  { referencia: '2026/0012', fecha: '2026-11-13', concepto: 'Mensajería', importe: 14.8, suplido: false, minuta: false },
]
