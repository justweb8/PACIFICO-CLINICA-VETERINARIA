import { crearSesion, error, hashClave, iguales, ip, json, leerJson, limitar, limpiarIntentos, mismoOrigen } from '../../server/util.js'

export async function onRequestPost({ env, request }) {
  if (!mismoOrigen(request)) return error('Origen no permitido.', 403)
  let datos
  try {
    datos = await leerJson(request, 2000)
  } catch {
    return error('Datos inválidos.')
  }
  const email = String(datos.email || '')
    .trim()
    .toLowerCase()
    .slice(0, 120)
  const clave = String(datos.clave || '').slice(0, 200)

  // 10 intentos por IP y 5 por correo cada 15 minutos.
  const okIp = await limitar(env, `login-ip:${ip(request)}`, 10, 900)
  const okEmail = await limitar(env, `login:${email}`, 5, 900)
  if (!okIp || !okEmail) return error('Demasiados intentos. Espera 15 minutos e inténtalo de nuevo.', 429)

  const u = await env.DB.prepare('SELECT id, hash, sal FROM usuarios WHERE email = ?').bind(email).first()
  // Si el correo no existe se calcula igual un hash, para no revelar qué correos existen.
  const calculado = await hashClave(clave, u?.sal || 'sal-ficticia')
  if (!u || !iguales(calculado, u.hash)) return error('Correo o contraseña incorrectos.', 401)

  await limpiarIntentos(env, `login:${email}`)
  return json({ ok: true, email }, 200, { 'set-cookie': await crearSesion(env, u.id) })
}
