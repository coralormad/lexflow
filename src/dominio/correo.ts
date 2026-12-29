export interface Correo {
  para: string
  asunto?: string
  texto?: string
}

const web = (base: string, para: string, asunto: string) => (c: Correo) =>
  `${base}${para}=${encodeURIComponent(c.para)}${c.asunto ? `&${asunto}=${encodeURIComponent(c.asunto)}` : ''}${c.texto ? `&body=${encodeURIComponent(c.texto.replaceAll('\n', '\r\n'))}` : ''}`

/** `largo`: a partir de ahí el enlace puede llegar cortado. Son topes prudentes, no los oficiales de cada servicio. */
export const SERVICIOS = {
  gmail: { nombre: 'Gmail', largo: 6000, componer: web('https://mail.google.com/mail/?view=cm&fs=1&', 'to', 'su') },
  outlook: { nombre: 'Outlook o Hotmail', largo: 2000, componer: web('https://outlook.live.com/mail/0/deeplink/compose?', 'to', 'subject') },
  empresa: { nombre: 'Outlook de empresa', largo: 2000, componer: web('https://outlook.office.com/mail/deeplink/compose?', 'to', 'subject') },
  yahoo: { nombre: 'Yahoo Mail', largo: 2000, componer: web('https://compose.mail.yahoo.com/?', 'to', 'subject') },
  equipo: {
    nombre: 'Otro, el de este equipo',
    largo: 2000,
    componer: (c: Correo) => {
      const datos = [c.asunto && `subject=${encodeURIComponent(c.asunto)}`, c.texto && `body=${encodeURIComponent(c.texto.replaceAll('\n', '\r\n'))}`].filter(Boolean).join('&')
      return `mailto:${encodeURIComponent(c.para).replace('%40', '@')}${datos && `?${datos}`}`
    },
  },
} as const
export type Servicio = keyof typeof SERVICIOS

export const esServicio = (v: unknown): v is Servicio => typeof v === 'string' && Object.hasOwn(SERVICIOS, v)

/** Si el texto no cabe en el enlace, se abre sin él para no enviarlo cortado: hay que pegarlo. */
export function enlaceCorreo(servicio: Servicio, correo: Correo): { href: string; pegar: boolean } {
  const { componer, largo } = SERVICIOS[servicio]
  const href = componer(correo)
  return href.length <= largo || !correo.texto ? { href, pegar: false } : { href: componer({ ...correo, texto: '' }), pegar: true }
}
