import { error, json } from '../../../server/util.js'
import { rpc } from './_koravet.js'

// POST /api/tienda/cancelar-reserva: libera de inmediato el stock reservado si el comprador cancela en pasarela.
export async function onRequestPost({ request, env }) {
  try {
    const { orderId, sedeSlug } = await request.json()
    if (!orderId) return error('Falta el ID del pedido.', 400)
    const released = await rpc(env, 'web_cancel_pending_order', { p_order_id: orderId }, true, sedeSlug)
    return json({ released: Boolean(released) })
  } catch (e) {
    return error(e.message || 'No se pudo liberar la reserva.', 400)
  }
}
