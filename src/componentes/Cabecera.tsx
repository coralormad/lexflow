import type { ReactNode } from 'react'

export function Cabecera({ titulo, children, previo, alerta = false }: { titulo: string; children?: ReactNode; previo: ReactNode; alerta?: boolean }) {
  return (
    <div className={`cabecera sobre-marino text-crema ${alerta ? 'bg-alerta' : 'bg-marino'}`}>
      <div className="contenedor pt-8 pb-12 lg:pt-12 lg:pb-16">
        <div className="text-crema/80">{previo}</div>
        <h1 className={`mt-4 ${titulo.length > 60 ? 'max-w-[36ch] text-[clamp(28px,3vw,44px)] leading-[1.15]' : 'max-w-[24ch] text-[clamp(38px,5vw,70px)] leading-[1.1]'} tracking-[-0.02em] text-crema`}>{titulo}</h1>
        {children}
      </div>
    </div>
  )
}
