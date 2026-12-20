import { aleatorio, claveValida, crearSesion, error, hashClave, iguales, ip, json, leerJson, limitar, mismoOrigen } from '../../server/util.js'

// Crea la cuenta del dueño la primera vez, o le pone una contraseña nueva si la olvidó.
// Requiere el código de activación (variable ADMIN_SETUP_TOKEN) y el correo autorizado (ADMIN_EMAIL),
// que solo se configuran en Cloudflare. Nadie más puede crear cuentas.
export async function onRequestPost({ env, request }) {
  if (!mismoOrigen(request)) return error('Origen no permitido.', 403)
  if (!env.ADMIN_SETUP_TOKEN || env.ADMIN_SETUP_TOKEN.length < 24 || !env.ADMIN_EMAIL)
    return error('La activación no está configurada en el servidor.', 503)
  if (!(await limitar(env, `activar:${ip(request)}`, 5, 3600))) return error('Demasiados intentos. Espera una hora.', 429)

  let datos
  try {
    datos = await leerJson(request, 2000)
  } catch {
    return error('Datos inválidos.')
  }
  const email = String(datos.email || '')
    .trim()
    .toLowerCase()
  if (!iguales(String(datos.codigo || ''), env.ADMIN_SETUP_TOKEN) || email !== env.ADMIN_EMAIL.trim().toLowerCase())
    return error('El código o el correo no son correctos.', 401)
  if (!claveValida(datos.clave)) return error('La contraseña debe tener al menos 10 caracteres, con letras y números.')

  const sal = aleatorio(16)
  const hash = await hashClave(datos.clave, sal)
  const fecha = new Date().toISOString()
  await env.DB.prepare(
    'INSERT INTO usuarios (email, hash, sal, creado) VALUES (?, ?, ?, ?) ON CONFLICT(email) DO UPDATE SET hash = excluded.hash, sal = excluded.sal',
  )
    .bind(email, hash, sal, fecha)
    .run()
  const u = await env.DB.prepare('SELECT id FROM usuarios WHERE email = ?').bind(email).first()
  // Cierra cualquier sesión anterior de esa cuenta.
  await env.DB.prepare('DELETE FROM sesiones WHERE usuario_id = ?').bind(u.id).run()
  return json({ ok: true, email }, 200, { 'set-cookie': await crearSesion(env, u.id) })
}
