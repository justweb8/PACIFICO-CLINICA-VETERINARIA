import { COOKIE, cookieBorrada, error, exigirSesion, json, sha256, usuarioActual } from '../../server/util.js'

// GET: ¿hay sesión? DELETE: cerrar sesión.

export async function onRequestGet({ env, request }) {
  const u = await usuarioActual(env, request)
  return u ? json({ email: u.email }) : error('Sin sesión.', 401)
}

export async function onRequestDelete(context) {
  const { env, request } = context
  const { respuesta } = await exigirSesion(context)
  if (respuesta) return json({ ok: true }, 200, { 'set-cookie': cookieBorrada })
  const token = (request.headers.get('cookie') || '')
    .split(/;\s*/)
    .find((p) => p.startsWith(`${COOKIE}=`))
    ?.slice(COOKIE.length + 1)
  if (token)
    await env.DB.prepare('DELETE FROM sesiones WHERE token_hash = ?')
      .bind(await sha256(token))
      .run()
  return json({ ok: true }, 200, { 'set-cookie': cookieBorrada })
}
