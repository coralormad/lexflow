/** La lechuza de Atenea identifica al asistente: guía, pero no es una persona. */
export const Lechuza = ({ className = 'size-11' }: { className?: string }) => (
  <svg viewBox="0 0 48 48" aria-hidden="true" className={`shrink-0 ${className}`}>
    <circle cx="24" cy="24" r="23" fill="#f3dfae" />
    <path d="M12 11c4 3 8 3.500 12 3.500S32 14 36 11c1.500 5 1.500 9 1 14-.8 8-6 13-13 13s-12.200-5-13-13c-.5-5-.5-9 1-14Z" fill="#050a34" />
    <circle cx="18" cy="21.500" r="4.600" fill="#f5f0e8" />
    <circle cx="30" cy="21.500" r="4.600" fill="#f5f0e8" />
    <circle cx="18" cy="21.500" r="1.900" fill="#050a34" />
    <circle cx="30" cy="21.500" r="1.900" fill="#050a34" />
    <path d="m24 24-2 3.500 2 2.500 2-2.500Z" fill="#f3dfae" />
    <path d="M19 33.500h.01M24 34.500h.01M29 33.500h.01" stroke="#f3dfae" strokeWidth="1.800" strokeLinecap="round" />
  </svg>
)
