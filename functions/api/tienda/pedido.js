import { error, json } from '../../../server/util.js'
import { rpc } from './_koravet.js'

// GET /api/tienda/pedido?codigo=PED-0001&t=token: consulta pública segura para QR y rastreo de delivery.
export async function onRequestGet({ request, env }) {
  try {
    const u = new URL(request.url)
    const codigo = (u.searchParams.get('codigo') || '').trim()
    const t = (u.searchParams.get('t') || '').trim()
    if (!codigo || !t) return error('Faltan el código de pedido y el token de rastreo.', 400)
    const ord = await rpc(env, 'web_track_order', { p_order_code: codigo, p_track_token: t }, false)
    if (!ord) return error('No encontramos un pedido con ese código y enlace de seguridad.', 404)
    return json({ order: ord })
  } catch (e) {
    return error(e.message || 'No se pudo consultar el pedido.', 502)
  }
}
