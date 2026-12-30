import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Icono } from './Icono'

export const Volver = ({ a, children }: { a: string; children: ReactNode }) => (
  <Link to={a} className="volver"><Icono nombre="volver" /><span className="min-w-0 truncate">{children}</span></Link>
)
