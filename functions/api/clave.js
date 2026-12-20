import { aleatorio, claveValida, error, exigirSesion, hashClave, iguales, json, leerJson } from '../../server/util.js'

// Cambiar la contraseña estando dentro del panel.
export async function onRequestPost(context) {
  const { env, request } = context
  const { usuario, respuesta } = await exigirSesion(context)
  if (respuesta) return respuesta
  let datos
  try {
    datos = await leerJson(request, 2000)
  } catch {
    return error('Datos inválidos.')
  }
  const u = await env.DB.prepare('SELECT hash, sal FROM usuarios WHERE id = ?').bind(usuario.id).first()
  if (!iguales(await hashClave(String(datos.actual || ''), u.sal), u.hash)) return error('La contraseña actual no es correcta.', 401)
  if (!claveValida(datos.nueva)) return error('La contraseña nueva debe tener al menos 10 caracteres, con letras y números.')
  const sal = aleatorio(16)
  await env.DB.prepare('UPDATE usuarios SET hash = ?, sal = ? WHERE id = ?')
    .bind(await hashClave(datos.nueva, sal), sal, usuario.id)
    .run()
  return json({ ok: true })
}
