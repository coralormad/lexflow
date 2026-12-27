import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router'
import { Aparece } from '../componentes/Aparece'
import { Asistente, type Pedido } from '../componentes/Asistente'
import { Cifra } from '../componentes/Cifra'
import { Flecha } from '../componentes/Flecha'
import { Imagen } from '../componentes/Imagen'
import { useSeccion } from '../componentes/useSeccion'
import { AREAS, CIFRAS, DESPACHO, PASOS } from '../datos/despacho'

const ENLACES = [
  { destino: '#despacho', nombre: 'El despacho' },
  { destino: '#areas', nombre: 'Áreas' },
  { destino: '#metodo', nombre: 'Cómo trabajamos' },
  { destino: '#contacto', nombre: 'Contacto' },
]
const ANCLAS = ENLACES.map((e) => e.destino)

const retardo = (ms: number) => ({ '--retardo': `${ms}ms` }) as CSSProperties

const TONOS = ['bg-crema text-marino', 'bg-white text-marino', 'bg-white text-marino', 'bg-pizarra text-crema']

function Menu() {
  const centinela = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const [solido, setSolido] = useState(false)
  const seccion = useSeccion(ANCLAS)
  const marca = (destino: string) => (seccion === destino ? 'location' : undefined)

  useEffect(() => {
    const nodo = centinela.current
    if (!nodo) return
    const observador = new IntersectionObserver(([e]) => setSolido(!e?.isIntersecting))
    observador.observe(nodo)
    return () => observador.disconnect()
  }, [])

  return (
    <>
      <div ref={centinela} className="absolute top-0 h-[60vh] w-px" aria-hidden="true" />
      <header className={`sobre-marino fixed inset-x-0 top-0 z-10 text-crema transition-colors duration-200 ${solido ? 'bg-marino' : ''}`}>
        <div className="contenedor flex items-center justify-between gap-6 py-5 lg:py-6">
          <a href="#inicio" className="font-serif text-[24px] leading-none tracking-[-0.02em] sm:text-[28px]">{DESPACHO.nombre}</a>
          <nav aria-label="Principal" className="hidden items-center gap-8 lg:flex">
            {ENLACES.map((e) => (
              <a key={e.destino} href={e.destino} aria-current={marca(e.destino)} className="enlace-seccion py-2">{e.nombre}</a>
            ))}
            <Link to="/radar" className="boton boton-crema">Acceso</Link>
          </nav>
          <button type="button" popoverTarget="menu" className="boton boton-crema lg:hidden">Menú</button>
        </div>
        <div className="progreso" aria-hidden="true" />
      </header>
      <div ref={panel} id="menu" popover="auto" className="menu-movil sobre-marino">
        <nav aria-label="Menú" className="flex h-full flex-col px-5 py-5">
          <button type="button" popoverTarget="menu" popoverTargetAction="hide" className="boton boton-crema self-end">Cerrar</button>
          <div className="escalonado mt-10">
            {ENLACES.map((e) => (
              <a key={e.destino} href={e.destino} aria-current={marca(e.destino)} onClick={() => panel.current?.hidePopover()} className="block border-b border-crema/25 py-5 font-serif text-[30px] underline-offset-8 aria-[current=location]:underline">{e.nombre}</a>
            ))}
          </div>
          <Link to="/radar" className="boton boton-crema mt-auto">Acceso del despacho</Link>
        </nav>
      </div>
    </>
  )
}

export function Portada() {
  const [pedido, setPedido] = useState<Pedido | null>(null)
  useLayoutEffect(() => {
    if (!location.hash) window.scrollTo({ top: 0, behavior: 'instant' })
    const anterior = document.title
    document.title = `${DESPACHO.nombre}, abogados`
    return () => {
      document.title = anterior
    }
  }, [])

  return (
    <div className="portada bg-papel">
      <Menu />
      <main>
        <section id="inicio" className="sobre-marino relative flex min-h-svh flex-col justify-end overflow-hidden bg-marino text-crema">
          <img src="/fotos/inicio.webp" width={2048} height={1152} alt="Dos abogados conversan en la escalinata de un pórtico griego al anochecer" fetchPriority="high" className="inicio-imagen absolute top-0 left-0 h-[54%] w-full max-w-none object-cover object-[74%_50%] mask-b-from-70% lg:top-auto lg:bottom-[12%] lg:h-[125%] lg:w-[125%] lg:object-[60%_50%]" />
          <div className="absolute inset-0 bg-linear-to-t from-marino via-marino/20 to-marino/35" />
          <div className="contenedor relative grid w-full gap-x-16 gap-y-10 pt-40 pb-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] lg:items-end lg:pb-28">
            <h1 className="entrada max-w-[15ch] text-[clamp(42px,5.2vw,78px)] leading-[1.08] tracking-[-0.02em] text-crema">Rigor jurídico para decisiones importantes</h1>
            <div className="entrada" style={retardo(120)}>
              <a href="#areas" className="boton boton-crema boton-grande">Cómo podemos ayudarle <Flecha abajo /></a>
              <p className="mt-8 max-w-[46ch] text-[17px] leading-relaxed lg:max-w-[32ch]">Asesoramos y defendemos a empresas y familias. Usted habla siempre con el abogado que lleva su asunto.</p>
            </div>
          </div>
        </section>

        <section id="despacho" className="ancla relative -mt-7 rounded-t-bloque bg-papel">
          <div className="contenedor py-24 lg:py-36">
            <Aparece>
              <p className="max-w-[24ch] font-serif text-[clamp(32px,4.4vw,64px)] leading-[1.16] tracking-[-0.02em] text-balance text-marino lg:ml-[16.6%]">
                Primero escuchamos. Después le decimos qué puede pasar, cuánto puede costar y qué haríamos nosotros.
              </p>
            </Aparece>
          </div>
        </section>

        <section id="areas" className="ancla marco pb-3 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-3">
          <div className="relative h-[110vw] max-h-[620px] lg:sticky lg:top-24 lg:h-[calc(100svh-108px)] lg:max-h-[860px]">
            <Imagen src="/fotos/balanza.webp" ancho={1100} alto={1650} alt="Una mano sostiene una balanza de bronce junto a una columna estriada" className="h-full rounded-bloque" />
            <h2 className="muesca muesca-arriba pr-7 pb-5 text-[clamp(32px,3.6vw,54px)] leading-[1.1] tracking-[-0.02em] lg:pr-10 lg:pb-7">Áreas de práctica</h2>
          </div>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:mt-0">
            {AREAS.map((a, i) => (
              <li key={a.nombre} style={retardo((i % 2) * 70)}>
                <Aparece className={`tarjeta-area flex h-full flex-col rounded-bloque p-7 sm:min-h-[260px] lg:min-h-[340px] lg:p-9 ${TONOS[i % TONOS.length]}`}>
                <h3 className="text-[clamp(26px,2.2vw,34px)] leading-tight tracking-[-0.01em] text-inherit">{a.nombre}</h3>
                <p className="mt-4 max-w-[36ch] text-[17px] leading-relaxed sm:mt-auto sm:pt-10">{a.texto}</p>
                {/* Ocupa toda la tarjeta (styles.css): se puede pulsar en cualquier punto. */}
                <button type="button" aria-label={`Contar mi caso: ${a.nombre}`} className="abrir-area mt-5 flex items-center gap-2 self-start py-1 font-medium" onClick={() => setPedido({ asunto: a.asunto })}>Contar mi caso <Flecha /></button>
                </Aparece>
              </li>
            ))}
          </ul>
        </section>

        <section className="marco pb-3" aria-label="El despacho en cifras">
          <div className="rounded-bloque bg-marino px-5 py-16 text-white sm:px-9 lg:px-16 lg:py-24">
            <h2 className="max-w-[30ch] text-[clamp(28px,2.9vw,42px)] leading-[1.2] text-white lg:ml-[31%]">Experiencia, método y una sola persona al frente de su asunto.</h2>
            <div className="mt-14 grid gap-x-[7%] gap-y-14 lg:grid-cols-[minmax(0,2fr)_minmax(0,5fr)]">
              <dl className="flex flex-col justify-between">
                {CIFRAS.map((c) => (
                  <div key={c.nombre} className="flex items-start justify-between gap-6 border-t border-white/50 pt-5 pb-14 last:pb-0 lg:pb-24">
                    <dt className="order-2 pt-1.5 text-right">{c.nombre}</dt>
                    <dd className="text-[clamp(48px,4.2vw,64px)] leading-none whitespace-nowrap"><Cifra valor={c.valor} sufijo={c.sufijo} /></dd>
                  </div>
                ))}
              </dl>
              <Imagen src="/fotos/consulta.webp" ancho={1600} alto={1066} alt="Una abogada escucha a un cliente en la sala de reuniones, bajo un relieve griego" className="aspect-[4/3] rounded-bloque lg:aspect-[16/10]" />
            </div>
          </div>
        </section>

        <section id="metodo" className="ancla marco py-20 lg:py-32">
          <Aparece className="grid gap-x-16 gap-y-6 px-2 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:items-end lg:px-9">
            <h2 className="max-w-[18ch] text-[clamp(34px,3.6vw,54px)] leading-[1.1] tracking-[-0.02em]">Tres costumbres griegas que seguimos respetando</h2>
            <p className="max-w-[46ch] text-[17px] leading-relaxed text-gris">Escuchar, dejarlo por escrito y respetar la decisión. Así trabajamos con usted.</p>
          </Aparece>
          <ol className="mt-12 grid gap-3 lg:mt-16 lg:grid-cols-3">
            {PASOS.map((p, i) => (
              <li key={p.nombre} style={retardo(i * 80)} className={`flex flex-col gap-3 ${i === 1 ? 'lg:flex-col-reverse' : ''}`}>
                <div className="relative">
                  <Imagen src={p.imagen} ancho={1100} alto={826} alt={p.alt} className="aspect-[4/3] rounded-bloque lg:aspect-[1/1]" />
                  <p className="muesca muesca-abajo pt-4 pr-2 pb-1.5 pl-6 font-serif text-[20px] leading-none text-marino">{p.simbolo}</p>
                </div>
                <Aparece className={`flex grow flex-col rounded-bloque p-7 lg:min-h-[330px] lg:p-9 ${['bg-crema', 'sobre-marino bg-marino text-crema', 'bg-crema'][i]}`}>
                  <h3 className="text-[30px] leading-tight text-inherit">{p.nombre}</h3>
                  <p className="mt-3 text-[17px] leading-relaxed">{p.texto}</p>
                  <p className={`mt-auto pt-8 text-[15px] leading-relaxed ${i === 1 ? 'text-crema/80' : 'text-gris'}`}>{p.origen}</p>
                </Aparece>
              </li>
            ))}
          </ol>
        </section>

        <section id="contacto" className="ancla marco pb-3">
          <div className="grid rounded-bloque bg-crema px-7 gap-x-16 gap-y-10 py-20 lg:px-16 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:items-end lg:py-32">
            <Aparece><h2 className="max-w-[14ch] text-[clamp(40px,5.2vw,78px)] leading-[1.08] tracking-[-0.02em]">Cuéntenos qué ocurre</h2></Aparece>
            <Aparece>
              <p className="max-w-[42ch] text-[17px] leading-relaxed">Escríbanos unas líneas. Un abogado le responderá en menos de 24 horas laborables.</p>
              <a href={`mailto:${DESPACHO.correo}`} className="boton boton-lleno boton-grande mt-8">Escribir al despacho</a>
              <p className="mt-4 text-gris">{DESPACHO.correo}</p>
            </Aparece>
          </div>
        </section>
      </main>
      <footer className="marco pb-3">
        <div className="sobre-marino flex flex-wrap rounded-bloque bg-marino px-7 text-crema lg:px-16 items-end justify-between gap-8 py-12">
          <div>
            <p className="font-serif text-[28px] leading-none">{DESPACHO.nombre}</p>
            <p className="mt-4 max-w-[52ch] text-[14px] text-crema/80">Despacho ficticio creado para mostrar LexFlow. Los nombres y las cifras son inventados y las fotografías están generadas con IA.</p>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link to="/privacidad" className="enlace py-2 text-crema">Privacidad</Link>
            <Link to="/radar" className="boton boton-crema">Acceso del despacho</Link>
          </div>
        </div>
      </footer>
      <Asistente pedido={pedido} alTerminar={() => setPedido(null)} />
    </div>
  )
}
