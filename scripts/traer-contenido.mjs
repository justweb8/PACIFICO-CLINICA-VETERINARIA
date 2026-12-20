// Antes del build: trae el contenido publicado desde el panel para que el HTML (lo que lee Google) esté al día.
// En Cloudflare Pages, define la variable CONTENIDO_URL = https://tudominio/api/contenido.
// Sin esa variable (o si falla), se usa src/contenido.json tal como está.
import { readFileSync, writeFileSync } from 'node:fs'
import { combinar } from '../src/combinar.js'

const url = process.env.CONTENIDO_URL
const archivo = 'src/contenido.json'

if (!url) {
  console.log('contenido: se usa src/contenido.json (sin CONTENIDO_URL)')
} else {
  try {
    const r = await fetch(url, { headers: { accept: 'application/json' } })
    if (r.status === 404) {
      console.log('contenido: el panel aún no tiene cambios guardados; se usa src/contenido.json')
    } else {
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      const { contenido, version } = await r.json()
      const base = JSON.parse(readFileSync(archivo, 'utf8'))
      writeFileSync(archivo, JSON.stringify({ ...combinar(base, contenido), version }, null, 2) + '\n')
      console.log(`contenido: versión ${version} del panel`)
    }
  } catch (e) {
    console.warn(`contenido: no se pudo traer (${e.message}); se usa src/contenido.json`)
  }
}
