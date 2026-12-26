import { useVisto } from './useVisto'

export function Imagen({ src, ancho, alto, alt, className = '' }: { src: string; ancho: number; alto: number; alt: string; className?: string }) {
  const [ref, visto] = useVisto<HTMLDivElement>()
  return (
    <div ref={ref} className={`overflow-hidden ${className}`}>
      <img src={src} width={ancho} height={alto} alt={alt} loading="lazy" data-visto={visto} className="revelar size-full object-cover" />
    </div>
  )
}
