import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

declare const process: { env: Record<string, string | undefined> }

// Sin estos datos la web se publicaría en blanco: es mejor que falle aquí y diga por qué.
const faltan = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY'].filter((n) => !process.env[n]?.trim())
if (process.env.VERCEL && faltan.length) throw new Error(`Faltan variables en Vercel (Settings > Environment Variables): ${faltan.join(', ')}`)

export default defineConfig({ plugins: [react(), tailwindcss()] })
