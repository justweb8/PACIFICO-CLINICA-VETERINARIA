// Después del build: sitemap, robots y hashes CSP de los scripts en línea.
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
const { sitio } = JSON.parse(readFileSync('src/contenido.json', 'utf8'))
const SITE_URL = sitio.url

const DIST = 'dist'

// Los manifiestos internos del build no deben publicarse (revelan nombres de archivos, incluido el panel).
rmSync(join(DIST, '.vite'), { recursive: true, force: true })

// Lo que está apagado en src/ajustes.js no se publica (nada lo enlaza, pero así ni siquiera existe).
const ajustes = readFileSync('src/ajustes.js', 'utf8')
const apagado = (nombre) => new RegExp(`${nombre}\\s*=\\s*false`).test(ajustes)
const sobrantes = [...(apagado('PANEL_ACTIVO') ? ['Panel-'] : []), ...(apagado('LIBRO_ACTIVO') ? ['LibroReclamaciones-'] : []), ...(apagado('OFERTAS_ACTIVO') ? ['Ofertas-'] : [])]
for (const f of readdirSync(join(DIST, 'assets'))) if (sobrantes.some((p) => f.startsWith(p))) rmSync(join(DIST, 'assets', f))

const htmls = []
const recorrer = (dir) => {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f)
    if (statSync(p).isDirectory()) recorrer(p)
    else if (f.endsWith('.html')) htmls.push(p)
  }
}
recorrer(DIST)

// Rutas públicas para el sitemap (sin la 404).
const rutas = htmls
  .map((p) => '/' + relative(DIST, p).split(sep).join('/').replace(/index\.html$/, '').replace(/\.html$/, ''))
  .map((r) => (r.length > 1 ? r.replace(/\/$/, '') : r))
  .filter((r) => !r.startsWith('/404') && !r.startsWith('/admin') && !r.startsWith('/checkout') && !r.startsWith('/pedido'))
  .sort()

const hoy = new Date().toISOString().slice(0, 10)
const prioridad = (r) => (r === '/' ? '1.0' : r.split('/').length > 2 ? '0.6' : '0.8')
writeFileSync(
  join(DIST, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    rutas.map((r) => `  <url><loc>${SITE_URL}${r}</loc><lastmod>${hoy}</lastmod><priority>${prioridad(r)}</priority></url>`).join('\n') +
    `\n</urlset>\n`,
)
writeFileSync(join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\n\nSitemap: ${SITE_URL}/sitemap.xml\n`)


// Hashes de los <script> en línea ejecutables, para permitirlos en la CSP sin 'unsafe-inline'.
const hashes = new Set()
for (const p of htmls) {
  const html = readFileSync(p, 'utf8')
  for (const m of html.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g)) {
    if (/type=["']?application\/(ld\+)?json/.test(m[1])) continue
    if (!m[2].trim()) continue
    hashes.add(`'sha256-${createHash('sha256').update(m[2]).digest('base64')}'`)
  }
}
const headers = join(DIST, '_headers')
writeFileSync(headers, readFileSync(headers, 'utf8').replace('__SCRIPT_HASHES__ ', hashes.size ? [...hashes].join(' ') + ' ' : ''))

console.log(`sitemap: ${rutas.length} rutas · CSP: ${hashes.size} scripts en línea`)
