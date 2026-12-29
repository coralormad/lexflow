import { useState } from 'react'
import { Link } from 'react-router'
import { BotonAccion } from '../componentes/BotonAccion'
import { Cabecera } from '../componentes/Cabecera'
import { Flecha } from '../componentes/Flecha'
import { ListaSenales } from '../componentes/ListaSenales'
import { HOY } from '../datos/demo'
import { fechaLarga } from '../dominio/formato'
import { construirRadar, type TipoSenal } from '../dominio/radar'
import { esUrgente } from '../dominio/plazos'
import { useEstado } from '../estado'

const FILTROS: { tipo: TipoSenal; nombre: string }[] = [
  { tipo: 'vencimiento', nombre: 'Vencen pronto' },
  { tipo: 'contradiccion', nombre: 'Con contradicciones' },
  { tipo: 'documentacion', nombre: 'Falta documentación' },
  { tipo: 'tarea', nombre: 'Tareas por hacer' },
  { tipo: 'inactividad', nombre: 'Sin actividad' },
]
const NUMEROS = ['', 'Un', 'Dos', 'Tres', 'Cuatro', 'Cinco', 'Seis', 'Siete', 'Ocho', 'Nueve']

export function Radar() {
  const { expedientes } = useEstado()
  const [filtro, setFiltro] = useState<TipoSenal | null>(null)
  const radar = construirRadar(expedientes, HOY)
  const atencion = radar.filter((r) => r.senales.length > 0)
  const alDia = radar.filter((r) => r.senales.length === 0)
  const visibles = atencion.filter((r) => !filtro || r.senales.some((s) => s.tipo === filtro))
  const n = atencion.length

  return (
    <>
      <Cabecera titulo={n === 0 ? 'Todo está al día' : `${NUMEROS[n] ?? n} ${n === 1 ? 'expediente necesita' : 'expedientes necesitan'} tu atención`} previo={<p className="first-letter:uppercase">{fechaLarga(HOY)}</p>}>
        <div role="group" aria-label="Filtrar por motivo" className="mt-12 grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-3 lg:mt-16 xl:grid-cols-5">
          {FILTROS.map(({ tipo, nombre }) => {
            const total = atencion.filter((r) => r.senales.some((s) => s.tipo === tipo)).length
            const activo = filtro === tipo
            return (
              <button
                key={tipo}
                type="button"
                aria-pressed={activo}
                disabled={total === 0 && !activo}
                onClick={() => setFiltro(activo ? null : tipo)}
                className={`cifra-filtro flex ${total > 99 ? 'flex-col' : 'flex-col sm:flex-row'} items-start justify-between gap-x-3 gap-y-1 border-t pt-4 pb-3 text-left disabled:cursor-default ${activo ? 'border-crema' : 'border-crema/50'}`}
              >
                <span className="text-[44px] leading-none">{total}</span>
                <span className={`pt-1 text-[14px] leading-snug ${total > 99 ? '' : 'sm:text-right'} ${activo ? 'font-semibold underline underline-offset-4' : ''}`}>{nombre}</span>
              </button>
            )
          })}
        </div>
      </Cabecera>

      <div className="contenedor mt-10 lg:mt-14">
        <div>
          {filtro && (
            <p className="mb-4 flex items-center gap-2" role="status">
              Mostrando {visibles.length} de {n}
              <button type="button" className="boton boton-discreto" onClick={() => setFiltro(null)}>Quitar filtro</button>
            </p>
          )}
          {visibles.length === 0 && (
            <p className="border-t border-linea py-8">
              {n === 0 ? (radar.length ? 'Ningún expediente tiene vencimientos cercanos, tareas atrasadas ni documentos pendientes.' : 'Todavía no hay expedientes abiertos.') : 'No queda ningún expediente con este motivo.'}
            </p>
          )}
          <ol>
            {visibles.map(({ expediente: e, senales, prioridad, accion }) => {
              const primero = atencion[0]?.expediente.id === e.id
              return (
                <li key={e.id} className={`entra grid gap-x-10 gap-y-5 border-t border-marino/30 py-10 first:border-t-0 md:grid-cols-[minmax(0,1fr)_auto] ${senales.some((s) => esUrgente(s.estado)) ? 'fila-urgente' : 'first:pt-0'}`}>
                  <div className="min-w-0">
                    <h2 className="text-[32px] leading-tight">
                      <Link to={`/expedientes/${e.id}`} className="enlace-titulo">{e.titulo} <Flecha /></Link>
                    </h2>
                    <p className="mt-1 mb-5 text-gris wrap-anywhere">{e.referencia}, {e.cliente.nombre}</p>
                    <ListaSenales senales={senales} />
                    <details className="mt-5 text-[14px]">
                      <summary className="w-fit cursor-pointer py-1 text-gris">Prioridad {prioridad}: ver cálculo</summary>
                      <ul className="mt-2 max-w-md">
                        {senales.map((s) => (
                          <li key={s.tipo + s.texto + s.evidencia} className="flex justify-between gap-6 border-t border-linea py-1.5">
                            <span>{s.regla}</span>
                            <span>+{s.puntos}</span>
                          </li>
                        ))}
                      </ul>
                    </details>
                  </div>
                  {accion && (
                    <div className="md:w-[220px]">
                      <h3 className="font-sans text-[13px] text-gris">Siguiente actuación</h3>
                      <p className="mt-1 mb-3 font-medium text-marino">{accion.recomendacion}</p>
                      <BotonAccion accion={accion} expediente={e} principal={primero} />
                    </div>
                  )}
                </li>
              )
            })}
          </ol>

          {!filtro && alDia.length > 0 && (
            <section className="mt-8 border-t border-marino/30 pt-7">
              <h2 className="text-[22px]">Al día</h2>
              <ul className="mt-3">
                {alDia.map(({ expediente: e }) => (
                  <li key={e.id} className="py-2">
                    <Link to={`/expedientes/${e.id}`} className="enlace">{e.titulo}</Link>
                    <span className="text-gris"> {e.referencia}, {e.cliente.nombre}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </>
  )
}
