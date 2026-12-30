import { esInterna } from './situacion'
import type { Cliente, Expediente } from './tipos'

/**
 * Datos de un cliente en JSON, para atender una petición de acceso o de portabilidad.
 * Es un punto de partida: qué se entrega lo decide el abogado, porque hay datos de terceros y secreto profesional.
 */
export function exportarCliente(c: Cliente, expedientes: Expediente[], hoy: string) {
  const suyos = expedientes.filter((e) => e.cliente.id === c.id)
  const internas = suyos.flatMap((e) => e.actuaciones).filter(esInterna).length
  const { id: _, notas, ...datos } = c
  return JSON.stringify({
    generado: hoy,
    aviso: 'Revisar antes de entregar: puede contener datos de otras personas.',
    omitido: [
      ...(notas ? ['Notas internas de la ficha'] : []),
      ...(internas ? [`${internas} ${internas === 1 ? 'anotación interna' : 'anotaciones internas'} de la cronología`] : []),
      'Contenido de los archivos: se descargan desde cada expediente',
      'Horas, gastos y minutas',
      'Consultas de la web que no se han aceptado',
    ],
    cliente: datos,
    expedientes: suyos.map((e) => ({
      referencia: e.referencia, titulo: e.titulo, materia: e.materia, fase: e.fase, estado: e.estado, responsable: e.responsable, ficha: e.ficha, vencimiento: e.asuntoVencimiento,
      documentos: e.documentos.map((d) => ({ titulo: d.titulo, tipo: d.tipo, fecha: d.fecha })),
      documentacionPedida: e.requeridos.map(({ nombre, recibido, solicitadoEl }) => ({ nombre, recibido, solicitadoEl })),
      tareas: e.tareas.map(({ titulo, vence, hecha }) => ({ titulo, vence, hecha })),
      cronologia: e.actuaciones.filter((a) => !esInterna(a)).map(({ fecha, texto }) => ({ fecha, texto })),
    })),
  }, null, 2)
}
