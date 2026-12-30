import type { ReactNode } from 'react'

interface Props { titulo: string; previo?: ReactNode; acciones?: ReactNode; children?: ReactNode }

/** Listas y formularios: compacta, para que el trabajo empiece cuanto antes. */
export function Cabecera({ titulo, children, previo, acciones }: Props) {
  return (
    <div className="contenedor-fijo flex flex-wrap items-end justify-between gap-x-8 gap-y-4 pt-6 lg:pt-8">
      <div className="min-w-0 flex-1 basis-[280px]">
        {previo && <div className="mb-1.5 text-gris">{previo}</div>}
        <h1 className={`wrap-anywhere tracking-[-0.015em] ${titulo.length > 60 ? 'text-[clamp(22px,2vw,28px)] leading-tight' : 'text-[clamp(30px,2.6vw,38px)] leading-[1.15]'}`}>{titulo}</h1>
        {children}
      </div>
      {acciones && <div className="flex flex-wrap gap-2">{acciones}</div>}
    </div>
  )
}

/** Radar y expediente: el bloque azul de la casa. En rojo solo si algo vence hoy o ya ha vencido. */
export function CabeceraBloque({ titulo, children, previo, lado, alerta = false }: Omit<Props, 'acciones'> & { lado?: ReactNode; alerta?: boolean }) {
  return (
    <div className="contenedor-fijo pt-4 lg:pt-5">
      <div className={`cabecera sobre-marino grid gap-x-12 gap-y-7 rounded-bloque p-5 text-crema sm:p-7 lg:p-9 ${alerta ? 'bg-alerta' : 'bg-marino'} ${lado ? 'lg:grid-cols-[minmax(0,1fr)_minmax(300px,360px)]' : ''}`}>
        <div className="min-w-0">
          {previo && <div className="text-crema/85">{previo}</div>}
          <h1 className={`mt-3 wrap-anywhere tracking-[-0.02em] text-crema ${titulo.length > 60 ? 'text-[clamp(22px,2.2vw,32px)] leading-[1.2]' : 'text-[clamp(32px,3.6vw,52px)] leading-[1.1]'}`}>{titulo}</h1>
          {children}
        </div>
        {lado}
      </div>
    </div>
  )
}
