import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

declare const process: { env: Record<string, string | undefined> }

// La conexión automática de Supabase con Vercel guarda los mismos datos públicos con otro nombre.
for (const n of ['SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY']) {
  const valor = process.env[`VITE_${n}`]?.trim() || process.env[`VITE_PUBLIC_${n}`]?.trim()
  if (valor) process.env[`VITE_${n}`] = valor
}

// Sin estos datos la web se publicaría en blanco: es mejor que falle aquí y diga por qué.
const faltan = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY'].filter((n) => !process.env[n]?.trim())
if (process.env.VERCEL && faltan.length) throw new Error(`Faltan variables en Vercel (Settings > Environment Variables): ${faltan.join(', ')}`)

export default defineConfig({ plugins: [react(), tailwindcss()] })
