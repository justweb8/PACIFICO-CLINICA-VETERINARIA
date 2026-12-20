import { SISTEMA_URL } from '../../../src/ajustes.js'
import { error, json } from '../../../server/util.js'
import { rpc } from './_koravet.js'

// GET /api/tienda/pedido?codigo=PED-0001&t=...: consulta pública segura para QR y rastreo (token o celular).
export async function onRequestGet({ request, env }) {
  try {
    const u = new URL(request.url)
    const codigo = (u.searchParams.get('codigo') || '').trim()
    const t = (u.searchParams.get('t') || '').trim()
    if (!codigo || !t) return error('Ingresa tu código de pedido y celular o clave de rastreo.', 400)
    const ord = await rpc(env, 'web_track_order', { p_order_code: codigo, p_track_token: t }, false)
    if (!ord) return error('No encontramos un pedido con ese código y celular/clave de rastreo.', 404)
    const delivery_photo_url = ord.delivery_photo_path
      ? `${SISTEMA_URL}/storage/v1/object/public/web/${ord.delivery_photo_path}`
      : null
    return json({ order: { ...ord, delivery_photo_url } })
  } catch (e) {
    return error(e.message || 'No se pudo consultar el pedido.', 502)
  }
}
