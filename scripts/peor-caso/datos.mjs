// Valores que una persona real podría escribir, o el máximo que acepta la base de datos. Todo es ficticio.
const id = (n) => `00000000-0000-4000-9000-${String(n).padStart(12, '0')}`
const vaciar = (db) => db.exec('truncate public.clientes, public.expedientes, public.actuaciones, public.tareas, public.documentos_requeridos, public.borradores, public.documentos, public.extracciones, public.horas, public.gastos, public.minutas, public.consultas, private.contadores, private.contadores_minutas cascade')
async function meter(db, tabla, filas) {
  for (const f of filas) {
    const k = Object.keys(f)
    await db.query(`insert into public.${tabla} (${k.join(', ')}) values (${k.map((_, i) => `$${i + 1}`).join(', ')})`, Object.values(f))
  }
}
/** Emite por el mismo camino que la pantalla: el total lo calcula la base de datos. */
async function emitir(db, expediente, iva, irpf, estado) {
  const { rows: [r] } = await db.query(`select b + round(b * $2::numeric / 100, 2) - round(b * $3::numeric / 100, 2) + s as t from (select
    coalesce((select sum(round(minutos * precio / 60, 2)) from public.horas where expediente_id = $1 and minuta_id is null and facturable), 0) as b,
    coalesce((select sum(importe) from public.gastos where expediente_id = $1 and minuta_id is null and suplido), 0) as s) x`, [expediente, iva, irpf])
  const { rows: [m] } = await db.query('select public.emitir_minuta($1, $2, $3, $4) as id', [expediente, iva, irpf, r.t])
  if (estado) await db.query('select public.cambiar_minuta($1, $2)', [m.id, estado])
}
const exp = (n, cliente, titulo, mas = {}) => ({ id: id(n), cliente_id: id(cliente), titulo, materia: 'Civil', fase: 'Estudio', responsable: 'Clara Montalbán', ...mas })
const hora = (e, fecha, minutos, concepto, precio, mas = {}) => ({ expediente_id: id(e), fecha, minutos, concepto, precio, ...mas })
const gasto = (e, fecha, concepto, importe, suplido) => ({ expediente_id: id(e), fecha, concepto, importe, suplido })

const COOPERATIVA = 'Sociedad Cooperativa Andaluza Olivarera Nuestra Señora de los Remedios y San Isidro Labrador de Villanueva de la Sierra, S. C. A., en liquidación concursal'.slice(0, 160).trim()
const TITULO = 'Impugnación de los acuerdos de la junta general extraordinaria sobre la ampliación de capital, la exclusión de socios y la responsabilidad de los administradores'.slice(0, 160).trim()
const CONCEPTO = 'Reunión con el administrador concursal, revisión de la contabilidad de los ejercicios 2021 a 2025, análisis de las actas de la junta general, redacción del borrador de demanda, llamada con el procurador y preparación de la documentación que hay que aportar antes de la audiencia previa señalada para marzo'.slice(0, 300)
const ENLACE = 'https://sede.example.org/expedientes/notificaciones/9f8e7d6c5b4a4c3d8e2f1a0b9c8d7e6f/acuse_de_recibo_firmado_v12.pdf'
const ARCHIVO = 'IMG_20260914_183022_HDR_contrato_arrendamiento_local_comercial_firmado_por_todas_las_partes_v12_DEFINITIVO_revisado'

async function peor(db, { U, OTRO }, rol = 'socio') {
  await vaciar(db)
  await db.query('insert into auth.users values ($1)', [OTRO])
  await db.query("insert into public.perfiles select $1, despacho_id, 'Bartolomé Fernández de Córdoba-Villavicencio y Ruiz de Alarcón', 'abogado' from public.perfiles where id = $2", [OTRO, U])
  await db.query("update public.perfiles set nombre = 'María José de la Cruz y Fernández-Wiśniewska' where id = $1", [U])
  await meter(db, 'clientes', [
    { id: id(1), tipo: 'empresa', nombre: COOPERATIVA, nif: 'F00000001', contacto: 'Aleksandra Wiśniewska-Kowalczyk', email: 'bartolome.fernandez.de.cordoba@cooperativa-olivarera-remedios.example.com', telefono: '+34 600 000 001 ext. 4021', notas: 'Llamar solo por la mañana.\n\nPreguntar por <b>administración</b> & contabilidad.' },
    { id: id(2), tipo: 'persona', nombre: 'Jo' },
    { id: id(3), tipo: 'persona', nombre: 'Đặng Thị Ngọc Hân', nif: 'X0000003T', email: 'a@example.org' },
    { id: id(4), tipo: 'persona', nombre: 'نور الهدى عبد الرحمن', nif: 'Y0000004Z' },
    { id: id(5), tipo: 'empresa', nombre: 'Construcciones <b>Sol & Mar</b>, S. L.', nif: 'B00000005', contacto: '👩🏽‍💻 Priya' },
  ])
  await meter(db, 'expedientes', [
    exp(11, 1, TITULO, { materia: 'Mercantil', cuantia: 999999999999.99, contrario: COOPERATIVA, organo: 'Sección de lo Mercantil n.º 12 del Tribunal de Instancia de Villanueva de la Sierra' }),
    exp(12, 2, 'X'),
    exp(13, 3, ARCHIVO),
    exp(14, 4, 'Reagrupación familiar', { estado: 'cerrado' }),
    exp(15, 5, 'Vicios ocultos <script>alert(1)</script> &amp; daños'),
  ])
  await meter(db, 'documentos', [
    { id: id(21), expediente_id: id(11), titulo: ARCHIVO, tipo: 'Notificación judicial', fecha: '2027-02-01', paginas: JSON.stringify([['SECCIÓN DE LO MERCANTIL N.º 12 DEL TRIBUNAL DE INSTANCIA', 'N.I.G.: 28079-00-2-2026-0123456', 'Ejecución de títulos no judiciales 123456/2026']]) },
    { id: id(22), expediente_id: id(11), titulo: 'Auto', tipo: 'Notificación judicial', fecha: '2027-01-15', paginas: JSON.stringify([['Juzgado de lo Penal n.º 1. Juzgado de lo Social n.º 2.', 'Recurso contencioso-administrativo n.º 1/2027']]) },
    { id: id(23), expediente_id: id(12), titulo: 'A', tipo: 'Otro', fecha: '2027-02-08' },
  ])
  await meter(db, 'actuaciones', [
    { expediente_id: id(11), fecha: '2027-02-08', texto: `Llamada con el cliente.\n${CONCEPTO}\n${ENLACE}`, autor: OTRO },
    { expediente_id: id(11), fecha: '2024-02-01', texto: 'Nota', autor: null },
  ])
  // Lo ya emitido: por cobrar, cobrado y anulado.
  await meter(db, 'horas', [hora(11, '2026-12-01', 1440, CONCEPTO, 350), hora(12, '2026-12-01', 1, 'X', 90), hora(13, '2027-01-04', 95, ENLACE, 99.99), hora(15, '2027-01-04', 60, 'Escrito <b>urgente</b> &amp; anexos', 100)])
  await meter(db, 'gastos', [gasto(11, '2026-12-02', 'Provisión para el perito y tasas', 12345678.9, true)])
  await emitir(db, id(11), 21, 19)
  await emitir(db, id(12), 21, 0, 'cobrada')
  await emitir(db, id(13), 10, 15, 'anulada')
  await emitir(db, id(15), 0, 7)
  // Lo pendiente: el importe mayor que admite la tabla, precio cero, un minuto y otro autor.
  await meter(db, 'horas', [
    hora(11, '2027-02-08', 1440, CONCEPTO, 999999.99), hora(11, '2027-02-07', 1, ENLACE, 0.5), hora(11, '2027-02-06', 30, 'Llamada', 0),
    hora(11, '2027-02-05', 615, '🦊 Repaso', 120, { usuario_id: OTRO }), hora(11, '2027-02-05', 45, 'Formación interna', 0, { facturable: false }),
    ...Array.from({ length: 53 }, (_, i) => hora(12, '2026-11-01', 1440, `Guardia ${i + 1}`, 90)), hora(14, '2026-10-01', 20, 'استشارة', 80),
  ])
  await meter(db, 'gastos', [gasto(11, '2027-02-03', 'Informe pericial', 9999999999.99, false), gasto(11, '2027-02-04', ENLACE, 1234567.89, true), gasto(12, '2027-02-04', 'Sello', 0.01, false)])
  if (rol !== 'socio') await db.query('update public.perfiles set rol = $2 where id = $1', [U, rol])
}

async function uno(db) {
  await vaciar(db)
  await meter(db, 'clientes', [{ id: id(1), tipo: 'persona', nombre: 'J' }])
  await meter(db, 'expedientes', [exp(11, 1, 'X')])
  await meter(db, 'documentos', [{ expediente_id: id(11), titulo: 'A', tipo: 'Otro', fecha: '2027-02-08' }])
  await meter(db, 'actuaciones', [{ expediente_id: id(11), fecha: '2027-02-07', texto: 'Nota' }])
  await meter(db, 'horas', [hora(11, '2027-02-08', 60, 'Nota', 1)])
  await emitir(db, id(11), 21, 0)
  await meter(db, 'horas', [hora(11, '2027-02-08', 1, 'X', 1)])
}

async function mil(db) {
  await vaciar(db)
  await db.exec(`
    insert into public.clientes (id, tipo, nombre) select ('00000000-0000-4000-9000-' || lpad(n::text, 12, '0'))::uuid, 'persona', 'Cliente ' || n from generate_series(1, 300) n;
    insert into public.expedientes (id, cliente_id, titulo, materia, fase, responsable) select ('00000000-0000-4000-9000-' || lpad((1000 + n)::text, 12, '0'))::uuid, ('00000000-0000-4000-9000-' || lpad(n::text, 12, '0'))::uuid, 'Reclamación ' || n, 'Civil', 'Estudio', 'Clara Montalbán' from generate_series(1, 300) n;
    insert into public.horas (expediente_id, fecha, minutos, concepto, precio) select ('00000000-0000-4000-9000-' || lpad((1001 + n % 300)::text, 12, '0'))::uuid, date '2027-02-08' - n % 365, 45, 'Estudio ' || n, 90 from generate_series(1, 1000) n;
    insert into public.horas (expediente_id, fecha, minutos, concepto, precio) select '00000000-0000-4000-9000-000000001001', date '2027-02-08' - n % 365, 30, 'Llamada ' || n, 90 from generate_series(1, 1000) n;
    insert into public.minutas (despacho_id, expediente_id, numero, fecha, cliente, lineas, base, iva, cuota_iva, irpf, cuota_irpf, suplidos, total)
      select d.id, ('00000000-0000-4000-9000-' || lpad((1001 + n % 300)::text, 12, '0'))::uuid, 'M-2026/' || lpad(n::text, 4, '0'), '2026-06-01', 'Cliente ' || (1 + n % 300), '[{"tipo":"hora","fecha":"2026-06-01","concepto":"Estudio","minutos":60,"precio":90,"importe":90}]', 90, 21, 18.9, 0, 0, 0, 108.9 from generate_series(1, 1000) n, (select id from public.despachos limit 1) d;`)
}

export const ESTADOS = {
  demo: { nombre: 'Demo', preparar: async () => {} },
  peor: { nombre: 'Peor caso', preparar: (db, u) => peor(db, u) },
  abogado: { nombre: 'Peor caso, abogado', preparar: (db, u) => peor(db, u, 'abogado') },
  vacio: { nombre: 'Vacío', preparar: vaciar },
  uno: { nombre: 'Uno', preparar: uno },
  mil: { nombre: '1.000 filas', preparar: mil },
}
