// LexFlow con datos que rompen pantallas. Solo desarrollo y solo datos ficticios:
//   npx vite --config scripts/peor-caso/vite.config.mjs
// Cada estado es una base de datos local en memoria, con las mismas restricciones que la real. No lee .env ni sale a internet.
import { PGlite } from '@electric-sql/pglite'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { ESTADOS } from './datos.mjs'

const PUERTO = 5371
process.env.VITE_SUPABASE_URL = `http://localhost:${PUERTO}/_api`
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = 'local'
const raiz = new URL('../../', import.meta.url)
const leer = (ruta) => readFileSync(new URL(ruta, raiz), 'utf8')
const U = '00000000-0000-4000-8000-0000000000a1'
const OTRO = '00000000-0000-4000-8000-0000000000b2'

const bases = {}
const base = (estado) => (bases[estado] ??= (async () => {
  const db = new PGlite()
  await db.exec(leer('supabase/tests/permisos.test.ts').match(/await nueva\.exec\(`([\s\S]*?)`\)/)[1])
  await db.query('insert into auth.users values ($1)', [U])
  await db.exec(leer('supabase/instalar.sql'))
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [U])
  await ESTADOS[estado].preparar(db, { U, OTRO })
  return db
})())

async function api(req, res) {
  const fin = (c, o) => { res.writeHead(c, { 'content-type': 'application/json' }); res.end(o === undefined ? '' : JSON.stringify(o)) }
  let t = ''
  for await (const x of req) t += x
  const cuerpo = t ? JSON.parse(t) : {}
  const url = new URL(req.url, 'http://x')
  if (url.pathname.startsWith('/auth/')) return fin(200, { id: U, aud: 'authenticated', role: 'authenticated' })
  const m = url.pathname.match(/^\/rest\/v1\/(rpc\/)?(\w+)$/)
  if (!m) return fin(404, { code: 'X', message: 'no imitado' })
  try {
    const db = await base(ESTADOS[req.headers['x-datos']] ? req.headers['x-datos'] : 'demo')
    fin(200, await db.transaction(async (tx) => {
      await tx.exec('set local role authenticated')
      const claves = Object.keys(cuerpo), v = Object.values(cuerpo)
      if (m[1]) return (await tx.query(`select ${m[2]}(${claves.map((k, i) => `${k} => $${i + 1}`).join(', ')}) as r`, v)).rows[0].r
      if (req.method === 'POST') { await tx.query(`insert into ${m[2]} (${claves.join(', ')}) values (${claves.map((_, i) => `$${i + 1}`).join(', ')})`, v); return null }
      if (req.method === 'DELETE') return (await tx.query(`delete from ${m[2]} where id = $1 returning id`, [url.searchParams.get('id').slice(3)])).rows
      throw Object.assign(new Error('no imitado'), { code: 'X' })
    }))
  } catch (e) { fin(400, { code: e.code ?? 'X', message: e.message }) }
}

/** Corre en la página antes que la aplicación: sesión ficticia, estado elegido y selector. */
function enPagina(estados, usuario) {
  const pedido = new URLSearchParams(location.search).get('datos')
  if (pedido) sessionStorage.setItem('datos', pedido)
  const estado = sessionStorage.getItem('datos') ?? 'demo'
  const b64 = (o) => btoa(JSON.stringify(o)).replaceAll('=', '')
  const exp = Math.floor(Date.now() / 1000) + 360000
  localStorage.setItem('sb-localhost-auth-token', JSON.stringify({ access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: usuario, exp, role: 'authenticated' })}.x`, token_type: 'bearer', expires_in: 360000, expires_at: exp, refresh_token: 'r', user: { id: usuario, aud: 'authenticated', role: 'authenticated' } }))
  const original = window.fetch
  window.fetch = (que, opciones = {}) => {
    if (!String(que?.url ?? que).includes('/_api/')) return original(que, opciones)
    const cabeceras = new Headers(opciones.headers)
    cabeceras.set('x-datos', estado)
    return original(que, { ...opciones, headers: cabeceras })
  }
  if (window.top !== window) return
  addEventListener('DOMContentLoaded', () => {
    const barra = document.createElement('div')
    barra.id = 'selector-datos'
    barra.style.cssText = 'position:fixed;bottom:12px;left:50%;transform:translateX(-50%);z-index:9999;display:flex;gap:2px;max-width:96vw;overflow-x:auto;padding:3px;border-radius:9px;background:#d4d4d8;font:13px system-ui'
    for (const [clave, nombre] of estados) {
      const b = document.createElement('button')
      b.textContent = nombre
      b.style.cssText = `padding:5px 10px;border-radius:7px;white-space:nowrap;color:#18181b;background:${clave === estado ? '#fff' : 'transparent'}`
      // Los identificadores cambian de un estado a otro: el detalle abierto puede no existir en el nuevo.
      b.onclick = () => { location.href = `${location.pathname.replace(/\/[0-9a-f-]{36}.*$/, '').replace('/economia/minutas', '/economia')}?datos=${clave}` }
      barra.append(b)
    }
    document.body.append(barra)
  })
}

export default {
  root: decodeURIComponent(raiz.pathname).replace(/^\/(\w:)/, '$1'),
  envDir: false,
  server: { port: PUERTO, strictPort: true },
  plugins: [react(), tailwindcss(), {
    name: 'peor-caso',
    apply: 'serve',
    configureServer: (s) => { s.middlewares.use('/_api', (req, res) => void api(req, res)) },
    transformIndexHtml: () => [{ tag: 'script', injectTo: 'head-prepend', children: `(${enPagina})(${JSON.stringify(Object.entries(ESTADOS).map(([k, e]) => [k, e.nombre]))}, ${JSON.stringify(U)})` }],
  }],
}
