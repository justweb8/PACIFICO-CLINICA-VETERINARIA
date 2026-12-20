import { error, exigirSesion, json, leerJson } from '../../server/util.js'

// GET: últimas versiones guardadas. POST { id }: volver a esa versión (se guarda como una versión nueva).

export async function onRequestGet(context) {
  const { respuesta } = await exigirSesion(context)
  if (respuesta) return respuesta
  const { results } = await context.env.DB.prepare('SELECT id, version, creado, autor FROM versiones ORDER BY id DESC LIMIT 60').all()
  return json({ versiones: results })
}

export async function onRequestPost(context) {
  const { env, request, waitUntil } = context
  const { usuario, respuesta } = await exigirSesion(context)
  if (respuesta) return respuesta
  let id
  try {
    id = Number((await leerJson(request, 200)).id)
  } catch {
    return error('Datos inválidos.')
  }
  const v = await env.DB.prepare('SELECT datos, version FROM versiones WHERE id = ?').bind(id).first()
  if (!v) return error('Esa versión ya no existe.', 404)
  const actual = await env.DB.prepare('SELECT version FROM contenido WHERE id = 1').first()
  const nueva = (actual?.version || 0) + 1
  const fecha = new Date().toISOString()
  await env.DB.batch([
    env.DB.prepare('INSERT OR REPLACE INTO contenido (id, datos, version, actualizado) VALUES (1, ?, ?, ?)').bind(v.datos, nueva, fecha),
    env.DB.prepare('INSERT INTO versiones (version, datos, creado, autor) VALUES (?, ?, ?, ?)').bind(
      nueva,
      v.datos,
      fecha,
      `${usuario.email} (restauró la versión ${v.version})`,
    ),
  ])
  if (env.DEPLOY_HOOK_URL) waitUntil(fetch(env.DEPLOY_HOOK_URL, { method: 'POST' }).catch(() => {}))
  return json({ ok: true, version: nueva })
}
