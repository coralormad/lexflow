/** La forma de la pantalla mientras llegan los datos: evita el salto de una página en blanco. */
export function Esqueleto() {
  return (
    <div className="lexflow grid min-h-dvh grid-rows-[56px_1fr] lg:grid-cols-[232px_minmax(0,1fr)] lg:grid-rows-1">
      <p role="status" className="sr-only">Cargando los datos del despacho…</p>
      <div aria-hidden="true" className="bg-marino px-5 py-3.5 lg:py-6"><p className="font-serif text-[26px] leading-none tracking-[-0.02em] text-crema">LexFlow</p></div>
      <div aria-hidden="true" className="contenedor space-y-5 pt-6 lg:pt-[80px]">
        <div className="hueso h-[210px]" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="hueso h-[118px]" />)}</div>
        <div className="hueso h-[260px]" />
      </div>
    </div>
  )
}
