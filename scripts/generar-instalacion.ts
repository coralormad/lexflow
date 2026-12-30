/** Une las migraciones y los datos ficticios en supabase/instalar.sql. Uso: npm run instalacion */
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { CLIENTES, CONSULTAS, EXPEDIENTES, GASTOS, HORAS, HOY } from '../src/datos/demo.ts'

const uuid = (...partes: string[]) => {
  const h = createHash('sha1').update(partes.join('/')).digest('hex')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`
}
const texto = (t: string) => `'${t.replaceAll("'", "''")}'`
const json = (v: unknown) => `${texto(JSON.stringify(v))}::jsonb`
const DESPACHO = uuid('despacho')

const clientes = CLIENTES.map((c) => ({ ...c, id: uuid('cliente', c.id) }))
const expedientes = EXPEDIENTES.map((e) => {
  const id = (tipo: string, x: string) => uuid(e.referencia, tipo, x)
  return {
    ...e, id: uuid('expediente', e.referencia), version: 0, cliente: { id: uuid('cliente', e.cliente.id) },
    requeridos: e.requeridos.map((r) => ({ ...r, id: id('requerido', r.id) })),
    tareas: e.tareas.map((t) => ({ ...t, id: id('tarea', t.id) })),
    actuaciones: e.actuaciones.map((a, i) => ({ ...a, id: id('actuacion', String(i)) })),
    documentos: e.documentos.map((d) => ({ ...d, id: id('documento', d.id), extracciones: d.extracciones.map((x) => ({ ...x, id: id('extraccion', d.id + x.id) })) })),
  }
})
const contadores = Object.entries(Object.groupBy(EXPEDIENTES, (e) => e.referencia.slice(0, 4)))
  .map(([anio, lista]) => [anio, Math.max(...lista!.map((e) => Number(e.referencia.slice(5))))])

// La carga gasta números del año simulado: se vuelve a cero para que el primer expediente nuevo sea el 0001.
const anioActual = HOY.slice(0, 4)
if (!contadores.some(([anio]) => anio === anioActual)) contadores.push([anioActual, 0])

/** Primero lo que va en una minuta y su emisión; después, lo pendiente. */
const apuntes = (minuta: boolean) => [
  ...HORAS.filter((h) => h.minuta === minuta).map((h) => `insert into public.horas (id, expediente_id, fecha, minutos, concepto, precio, facturable) values ('${uuid('hora', h.referencia, h.concepto)}', '${uuid('expediente', h.referencia)}', '${h.fecha}', ${h.minutos}, ${texto(h.concepto)}, ${h.precio}, ${h.facturable});`),
  ...GASTOS.filter((g) => g.minuta === minuta).map((g) => `insert into public.gastos (id, expediente_id, fecha, concepto, importe, suplido) values ('${uuid('gasto', g.referencia, g.concepto)}', '${uuid('expediente', g.referencia)}', '${g.fecha}', ${texto(g.concepto)}, ${g.importe}, ${g.suplido});`),
].join('\n')
const conMinuta = [...new Set([...HORAS, ...GASTOS].filter((x) => x.minuta).map((x) => x.referencia))]
const emitir = conMinuta.map((r) => {
  const base = HORAS.filter((h) => h.referencia === r && h.minuta).reduce((t, h) => t + (h.minutos * h.precio) / 60, 0)
  const suplidos = GASTOS.filter((g) => g.referencia === r && g.minuta).reduce((t, g) => t + g.importe, 0)
  return `select public.emitir_minuta('${uuid('expediente', r)}', 21, 0, ${(base * 1.21 + suplidos).toFixed(2)});`
}).join('\n')

const datos = `-- Datos ficticios. El usuario se crea antes en Authentication, nunca aquí.
do $$
begin
  if (select count(*) from auth.users) <> 1 then
    raise exception 'Crea primero un único usuario en Authentication > Users y vuelve a ejecutar este archivo';
  end if;
end $$;
insert into public.despachos (id, nombre, fecha_simulada, recibe_consultas) values ('${DESPACHO}', 'Montalbán Rueda, abogados', '${HOY}', true);
insert into public.perfiles (id, despacho_id, nombre, rol) select id, '${DESPACHO}', 'Clara Montalbán', 'socio' from auth.users;
-- Se cargan en nombre de ese usuario y con las mismas funciones que usa la aplicación.
select set_config('request.jwt.claim.sub', id::text, true), set_config('request.jwt.claims', json_build_object('sub', id)::text, true) from auth.users;
${clientes.map((c) => `select public.guardar_cliente(${json(c)});`).join('\n')}
${expedientes.map((e) => `select public.guardar_expediente(${json(e)});\nupdate public.expedientes set referencia = ${texto(e.referencia)} where id = '${e.id}';`).join('\n')}
${apuntes(true)}
${emitir}
${apuntes(false)}
insert into private.contadores values ${contadores.map(([a, n]) => `('${DESPACHO}', ${a}, ${n})`).join(', ')}
on conflict (despacho_id, anio) do update set ultimo = excluded.ultimo;
insert into public.consultas (id, despacho_id, fecha, asunto, respuestas, relato, tiene, nombre, email) values
${CONSULTAS.map((c) => `('${uuid('consulta', c.id)}', '${DESPACHO}', '${c.fecha}', ${texto(c.asunto)}, ${json(c.respuestas)}, ${texto(c.relato)}, array[${c.tiene.map(texto).join(', ')}], ${texto(c.nombre)}, ${texto(c.email)})`).join(',\n')};
`

const carpeta = 'supabase/migrations'
const migraciones = readdirSync(carpeta).sort().map((f) => readFileSync(`${carpeta}/${f}`, 'utf8'))
writeFileSync('supabase/instalar.sql', ['-- Generado por scripts/generar-instalacion.ts. No editar a mano.\nbegin;', ...migraciones, datos, `commit;

-- Si todo ha ido bien, Supabase muestra esta fila.
select 'Instalación completa' as resultado, (select count(*) from public.expedientes) as expedientes;
`].join('\n\n'))
