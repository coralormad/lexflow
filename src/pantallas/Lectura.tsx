import { useEffect, useRef, useState } from 'react'
import { useParams, useSearchParams } from 'react-router'
import { AbrirArchivo } from '../componentes/AbrirArchivo'
import { Cabecera } from '../componentes/Cabecera'
import { Campo, enfocarError } from '../componentes/Campo'
import { Volver } from '../componentes/Volver'
import { HOY } from '../datos/demo'
import { citaContiene, contrastar, localizarCita } from '../dominio/citas'
import { ETIQUETAS, fechaCorta, leerValor, mostrarValor } from '../dominio/formato'
import type { Errores } from '../dominio/gestion'
import { leerNovedad, type FormularioNovedad } from '../dominio/novedades'
import type { Documento, Expediente, Extraccion } from '../dominio/tipos'
import { useEstado } from '../estado'
import { NoEncontrado } from './NoEncontrado'

const idCita = (x: string) => `cita-${x}`
/** Párrafo al que lleva un resumen del expediente. */
const CITADO = 'citado'
const idDato = (x: string) => `dato-${x}`

function mostrar(id: string, conRaton: boolean, block: ScrollLogicalPosition = 'center') {
  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches
  document.getElementById(id)?.scrollIntoView({ block, behavior: conRaton && !reducido ? 'smooth' : 'instant' })
}

export function Lectura() {
  const { id, doc } = useParams()
  const [parametros] = useSearchParams()
  const { expedientes } = useEstado()
  const e = expedientes.find((x) => x.id === id)
  const d = e?.documentos.find((x) => x.id === doc)
  const inicial = parametros.get('dato')
  const cita = parametros.get('cita')
  const citado = d && cita ? localizarCita(d.paginas, cita) : null
  const [activo, setActivo] = useState<string | null>(inicial)

  useEffect(() => {
    if (inicial) mostrar(idCita(inicial), false)
    else if (cita) mostrar(CITADO, false)
  }, [inicial, cita])

  if (!e || !d || d.paginas.length === 0) return <NoEncontrado />
  const pendientes = d.extracciones.filter((x) => x.estado === 'pendiente').length

  return (
    <>
      <Cabecera titulo={d.titulo} previo={<Volver a={`/expedientes/${e.id}`}>{e.titulo}</Volver>} acciones={d.ruta && <AbrirArchivo documento={d} />}>
        <p className="mt-1.5 text-gris">{d.tipo}, {fechaCorta(d.fecha)}</p>
        {!d.ruta && <p className="mt-2 max-w-[75ch] text-[14px] text-gris">Demostración: el documento y sus datos se han preparado a mano, sin IA. La comprobación de citas y la revisión son reales.</p>}
      </Cabecera>

      <div className="contenedor mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        <section aria-label="Datos encontrados" className="tarjeta min-w-0 px-1 py-5 xl:sticky xl:top-[76px] xl:order-2 xl:max-h-[calc(100dvh-96px)] xl:self-start xl:overflow-y-auto xl:[scrollbar-width:thin]">
          <h2 className="px-4 text-[22px] leading-tight">{pendientes ? `${pendientes} ${pendientes === 1 ? 'dato' : 'datos'} por revisar` : d.extracciones.length ? 'Todo revisado' : 'Sin datos para la ficha'}</h2>
          <p className="mt-1 mb-4 px-4 text-gris">{d.extracciones.length ? 'Nada cambia en la ficha hasta que lo apruebes.' : 'La IA no ha encontrado ningún dato que proponer. Revisa el documento por si falta algo.'}</p>
          <ul>
            {d.extracciones.map((x) => (
              <Dato key={x.id} e={e} d={d} x={x} activo={activo === x.id} alVerCita={(raton) => { setActivo(x.id); mostrar(idCita(x.id), raton) }} />
            ))}
          </ul>
        </section>
        <section aria-label="Documento" className="min-w-0 space-y-6 rounded-[14px] bg-crema p-3 sm:p-8 xl:order-1">
          {d.paginas.map((parrafos, p) => (
            <article key={p} aria-label={`Página ${p + 1}`} className="mx-auto max-w-[680px] bg-white px-6 py-10 sm:px-14 sm:py-16">
              {parrafos.length === 0 && <p className="text-gris">Esta página no tiene texto que se pueda leer. Mírala en el archivo original.</p>}
              {parrafos.map((texto, i) => (
                <Parrafo key={i} texto={texto} pagina={p} parrafo={i} d={d} activo={activo} citado={citado?.pagina === p && citado.parrafo === i} alPulsar={(x, raton) => { setActivo(x); mostrar(idDato(x), raton, 'nearest') }} />
              ))}
              <p className="mt-10 text-center text-[13px] text-gris">Página {p + 1} de {d.paginas.length}</p>
            </article>
          ))}
        </section>
      </div>
    </>
  )
}

interface PropsParrafo {
  texto: string
  pagina: number
  parrafo: number
  d: Documento
  activo: string | null
  citado: boolean
  alPulsar: (extraccion: string, raton: boolean) => void
}

function Parrafo({ texto, pagina, parrafo, d, activo, citado, alPulsar }: PropsParrafo) {
  const marcas = d.extracciones
    .map((x) => ({ x, u: localizarCita(d.paginas, x.cita) }))
    .filter((m) => m.u?.pagina === pagina && m.u.parrafo === parrafo)
    .sort((a, b) => a.u!.inicio - b.u!.inicio)
  const limpio = texto.replace(/\s+/g, ' ').trim()
  const cabecera = limpio === limpio.toUpperCase()
  const trozos = []
  let desde = 0
  for (const { x, u } of marcas) {
    if (!u || u.inicio < desde) continue
    // Dos datos pueden compartir frase: la marca responde por todas las citas que empiezan dentro de ella.
    const dentro = marcas.filter((m) => m.x !== x && m.u!.inicio >= u.inicio && m.u!.inicio < u.fin)
    trozos.push(limpio.slice(desde, u.inicio))
    trozos.push(
      <mark key={x.id} id={idCita(x.id)} role="button" tabIndex={0} className="cita" data-activa={activo === x.id || dentro.some((m) => m.x.id === activo)} aria-label={`${limpio.slice(u.inicio, u.fin)}. Ver dato: ${ETIQUETAS[x.campo]}`}
        onClick={() => alPulsar(x.id, true)}
        onKeyDown={(ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); alPulsar(x.id, false) } }}>
        {dentro.map((m) => <span key={m.x.id} id={idCita(m.x.id)} />)}
        {limpio.slice(u.inicio, u.fin)}
      </mark>,
    )
    desde = u.fin
  }
  trozos.push(limpio.slice(desde))
  return <p id={citado ? CITADO : undefined} className={`mb-4 font-serif text-[17px] leading-[1.65] ${cabecera ? 'font-semibold' : ''} ${citado ? '-mx-3 bg-crema px-3 py-2' : ''}`}>{citado && <span className="sr-only">Párrafo citado: </span>}{trozos}</p>
}

const CONTRASTE = {
  coincide: { texto: 'Coincide con la ficha', color: 'text-ok' },
  nuevo: { texto: 'No consta en la ficha', color: 'text-gris' },
}

function Dato({ e, d, x, activo, alVerCita }: { e: Expediente; d: Documento; x: Extraccion; activo: boolean; alVerCita: (raton: boolean) => void }) {
  const { aprobar, descartar, deshacer, ultimaRevision } = useEstado()
  const [editando, setEditando] = useState(false)
  const [error, setError] = useState(false)
  const entrada = useRef<HTMLInputElement>(null)
  const ubicacion = localizarCita(d.paginas, x.cita)
  const contiene = citaContiene(x)
  const verificado = ubicacion !== null && contiene
  const contraste = contrastar(e, x)
  const nombre = ETIQUETAS[x.campo]
  const inicial = x.campo === 'cuantia' ? Number(x.valor).toFixed(2).replace('.', ',') : x.valor

  const guardar = () => {
    const valor = leerValor(x.campo, entrada.current?.value ?? '')
    if (valor === null) {
      setError(true)
      entrada.current?.focus()
      return
    }
    setEditando(false)
    aprobar(e.id, d.id, x.id, { valor })
  }

  return (
    <li id={idDato(x.id)} className={`border-t border-trazo px-4 py-5 transition-colors duration-150 ${activo ? 'bg-crema/60' : ''}`}>
      <h3 className="font-sans text-[14px] text-gris">{nombre}</h3>
      <p className="mt-0.5 text-[18px] font-medium text-marino">{mostrarValor(x.campo, x.valor)}</p>

      {ubicacion ? (
        <button type="button" className="enlace mt-1 py-1 text-left text-[14px]" onClick={(ev) => alVerCita(ev.detail > 0)}>
          «{x.cita}»,{' pág.\u00a0'}{ubicacion.pagina + 1}
        </button>
      ) : null}
      {!verificado && (
        <p className={`mt-1 text-[14px] ${x.estado === 'aprobada' ? 'text-gris' : 'text-alerta'}`}>
          {x.estado === 'aprobada' ? (ubicacion ? 'Escrito a mano.' : 'Escrito a mano, sin cita en el documento.') : `Sin verificar: ${ubicacion ? 'la cita no contiene este dato' : 'la cita no aparece en el documento'}. Escribe el dato a mano si es correcto.`}
        </p>
      )}

      {x.estado !== 'pendiente' ? (
        <p className="mt-3 flex min-h-10 items-center gap-2" role="status">
          <span className={x.estado === 'aprobada' ? 'font-medium text-ok' : 'text-gris'}>
            {x.estado === 'aprobada' ? 'Aprobado' : contraste === 'contradice' ? 'Se mantiene la ficha' : 'Descartado'}
          </span>
          {ultimaRevision === `${e.id}/${d.id}/${x.id}` && <button type="button" className="boton boton-discreto" onClick={deshacer}>Deshacer</button>}
        </p>
      ) : (
        <>
          {contraste === 'contradice' && x.campo !== 'tarea' ? (
            <p className="mt-2 font-medium text-alerta">La ficha dice {mostrarValor(x.campo, e.ficha[x.campo])}</p>
          ) : (
            contraste !== 'contradice' && x.campo !== 'tarea' && <p className={`mt-2 text-[14px] ${CONTRASTE[contraste].color}`}>{CONTRASTE[contraste].texto}</p>
          )}
          {editando && x.campo === 'tarea' ? (
            <NuevaTarea e={e} x={x} alGuardar={(valor, vence) => { setEditando(false); aprobar(e.id, d.id, x.id, { valor, vence }) }} alCancelar={() => setEditando(false)} />
          ) : editando ? (
            <form className="mt-3" onSubmit={(ev) => { ev.preventDefault(); guardar() }}>
              <label htmlFor={`valor-${x.id}`} className="text-[14px] font-medium">{nombre}</label>
              <input ref={entrada} id={`valor-${x.id}`} className="campo mt-1" type={x.campo === 'fechaLimite' ? 'date' : 'text'} inputMode={x.campo === 'cuantia' ? 'decimal' : undefined} maxLength={1000} defaultValue={inicial} autoFocus aria-invalid={error} aria-describedby={error ? `error-${x.id}` : undefined} onChange={() => setError(false)} />
              {error && <p id={`error-${x.id}`} className="mt-1 text-[14px] text-alerta">{x.campo === 'cuantia' ? 'Escribe un importe, por ejemplo 42.800,00' : 'Completa este campo'}</p>}
              <div className="mt-3 flex gap-2">
                <button type="submit" className="boton boton-lleno">Guardar y aprobar</button>
                <button type="button" className="boton boton-discreto" onClick={() => { setEditando(false); setError(false) }}>Cancelar</button>
              </div>
            </form>
          ) : (
            <div className="mt-3 flex flex-wrap gap-2">
              {x.campo === 'tarea' && <button type="button" className="boton" onClick={() => setEditando(true)}>Crear tarea</button>}
              {x.campo !== 'tarea' && verificado && (
                <button type="button" className={`boton ${contraste === 'contradice' ? 'boton-lleno' : ''}`} onClick={() => aprobar(e.id, d.id, x.id)}>
                  {contraste === 'contradice' ? 'Actualizar ficha' : 'Aprobar'}
                </button>
              )}
              {x.campo !== 'tarea' && <button type="button" className={`boton ${verificado ? 'boton-discreto' : ''}`} onClick={() => setEditando(true)}>{verificado ? 'Corregir' : 'Escribir a mano'}</button>}
              <button type="button" className="boton boton-discreto" onClick={() => descartar(e.id, d.id, x.id)}>{contraste === 'contradice' ? 'Mantener ficha' : 'Descartar'}</button>
            </div>
          )}
        </>
      )}
    </li>
  )
}

/** La fecha empieza vacía: LexFlow no la deduce del documento ni de la ficha. */
function NuevaTarea({ e, x, alGuardar, alCancelar }: { e: Expediente; x: Extraccion; alGuardar: (titulo: string, vence: string) => void; alCancelar: () => void }) {
  const [errores, setErrores] = useState<Errores<FormularioNovedad>>({})
  const enviar = (formulario: HTMLFormElement) => {
    const datos = new FormData(formulario)
    const r = leerNovedad('tarea', { clase: '', resultado: '', seguimiento: '', detalle: String(datos.get(`detalle-${x.id}`)), dia: String(datos.get(`dia-${x.id}`)) }, e, HOY)
    setErrores(r.errores ?? {})
    if (r.errores) return enfocarError(formulario, Object.fromEntries(Object.keys(r.errores).map((c) => [`${c}-${x.id}`, true])))
    if (r.valor.tipo === 'tarea') alGuardar(r.valor.titulo, r.valor.vence)
  }
  return (
    <form noValidate className="mt-3 space-y-4" onSubmit={(ev) => { ev.preventDefault(); enviar(ev.currentTarget) }}>
      <Campo id={`detalle-${x.id}`} etiqueta="Qué hay que hacer" maxLength={300} autoComplete="off" defaultValue={x.valor} error={errores.detalle} />
      <Campo id={`dia-${x.id}`} etiqueta="Para cuándo" type="date" min="2000-01-01" max="2100-12-31" error={errores.dia} autoFocus
        ayuda={`Elígela tú: LexFlow no calcula plazos.${e.ficha.fechaLimite ? ` Fecha límite en la ficha: ${fechaCorta(e.ficha.fechaLimite)}.` : ''}`} />
      <div className="flex gap-2">
        <button type="submit" className="boton boton-lleno">Crear tarea</button>
        <button type="button" className="boton boton-discreto" onClick={alCancelar}>Cancelar</button>
      </div>
    </form>
  )
}
