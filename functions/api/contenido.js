import base from '../../src/contenido.json'
import { error, exigirSesion, json, leerJson } from '../../server/util.js'

// GET: contenido publicado (público). PUT: guardar desde el panel (con sesión).

export async function onRequestGet({ env }) {
  const fila = await env.DB.prepare('SELECT datos, version, actualizado FROM contenido WHERE id = 1').first()
  if (!fila) return json({ contenido: null, version: 0 }, 404)
  return new Response(`{"version":${fila.version},"actualizado":${JSON.stringify(fila.actualizado)},"contenido":${fila.datos}}`, {
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-cache' },
  })
}

export async function onRequestPut(context) {
  const { env, request, waitUntil } = context
  const { usuario, respuesta } = await exigirSesion(context)
  if (respuesta) return respuesta

  let cuerpo
  try {
    cuerpo = await leerJson(request)
  } catch (e) {
    return error(e.message === 'Demasiado grande.' ? 'El contenido es demasiado grande.' : 'Datos inválidos.')
  }
  const { contenido, version } = cuerpo || {}
  const problema = validar(contenido)
  if (problema) return error(problema)

  const actual = await env.DB.prepare('SELECT version FROM contenido WHERE id = 1').first()
  const versionActual = actual?.version || 0
  if (version !== versionActual) return error('Alguien guardó cambios mientras editabas. Recarga el panel para ver la versión más nueva.', 409)

  const nueva = versionActual + 1
  const fecha = new Date().toISOString()
  const datos = JSON.stringify({ ...contenido, version: undefined })
  await env.DB.batch([
    env.DB.prepare('INSERT OR REPLACE INTO contenido (id, datos, version, actualizado) VALUES (1, ?, ?, ?)').bind(datos, nueva, fecha),
    env.DB.prepare('INSERT INTO versiones (version, datos, creado, autor) VALUES (?, ?, ?, ?)').bind(nueva, datos, fecha, usuario.email),
    env.DB.prepare('DELETE FROM versiones WHERE id NOT IN (SELECT id FROM versiones ORDER BY id DESC LIMIT 60)'),
  ])

  // Reconstruye el HTML estático (para Google) si se configuró el Deploy Hook de Cloudflare Pages.
  if (env.DEPLOY_HOOK_URL) waitUntil(fetch(env.DEPLOY_HOOK_URL, { method: 'POST' }).catch(() => {}))

  return json({ ok: true, version: nueva, actualizado: fecha })
}

// Comprueba que el contenido tenga la misma forma que el original, para que la página nunca se rompa.
function validar(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return 'Contenido inválido.'
  const tipo = (v) => (Array.isArray(v) ? 'lista' : v === null ? 'nulo' : typeof v)
  const revisar = (modelo, valor, ruta) => {
    if (modelo === undefined) return null
    if (tipo(modelo) !== tipo(valor)) return `Falta o está mal el campo "${ruta}".`
    if (typeof valor === 'string' && valor.length > 20000) return `El texto de "${ruta}" es demasiado largo.`
    if (tipo(modelo) === 'object') {
      for (const k of Object.keys(modelo)) {
        const p = revisar(modelo[k], valor[k], `${ruta}.${k}`)
        if (p) return p
      }
    }
    if (Array.isArray(modelo) && modelo.length && typeof modelo[0] === 'object') {
      if (valor.length > 300) return `"${ruta}" tiene demasiados elementos.`
      for (let i = 0; i < valor.length; i++) {
        if (!valor[i] || typeof valor[i] !== 'object') return `Elemento ${i + 1} de "${ruta}" inválido.`
      }
    }
    return null
  }
  for (const k of Object.keys(base)) {
    if (k === 'version') continue
    const p = revisar(base[k], c[k], k)
    if (p) return p
  }
  if (!/^\d{8,15}$/.test(c.clinica.whatsapp)) return 'El número de WhatsApp debe tener solo dígitos, con el código de país (ej.: 51999999999).'
  if (!/^https:\/\//.test(c.sitio.url)) return 'La dirección del sitio debe empezar con https://'
  for (const r of c.clinica.redes) if (!/^https:\/\//.test(r.url || '')) return `El enlace de ${r.red} debe empezar con https://`
  if (c.pie?.credito?.url && !/^https:\/\//.test(c.pie.credito.url)) return 'El enlace del crédito debe empezar con https://'
  for (const a of c.inicio.accesos) if (!/^\/[\w/-]*$/.test(a.to || '')) return `El enlace "${a.to}" debe ser una página del sitio (ej.: /ofertas).`
  const slugs = new Set()
  for (const s of c.servicios) {
    if (!/^[a-z0-9-]{2,60}$/.test(s.slug || ''))
      return `La dirección web del servicio "${s.nombre}" solo puede tener letras minúsculas, números y guiones.`
    if (slugs.has(s.slug)) return `Hay dos servicios con la misma dirección web: ${s.slug}`
    slugs.add(s.slug)
  }
  const guias = new Set()
  for (const g of c.consejos || []) {
    if (!/^[a-z0-9-]{2,80}$/.test(g.slug || '')) return `La dirección web de la guía "${g.titulo}" solo puede tener letras minúsculas, números y guiones.`
    if (guias.has(g.slug)) return `Hay dos guías con la misma dirección web: ${g.slug}`
    guias.add(g.slug)
  }
  const imagenes = JSON.stringify(c).match(/"(foto|fotoMovil|logoIcono|logoTexto)":"[^"]*"/g) || []
  for (const m of imagenes) {
    const url = m.split('":"')[1].slice(0, -1)
    if (url && !url.startsWith('/')) return 'Las imágenes deben subirse desde el panel.'
  }
  return null
}
