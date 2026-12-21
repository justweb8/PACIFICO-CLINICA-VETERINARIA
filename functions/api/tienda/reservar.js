import { error, json } from '../../../server/util.js'
import { initGatewaySession, rpc } from './_koravet.js'

// POST /api/tienda/reservar: reserva stock temporalmente en KoraVet y prepara sesión de pasarela (Culqi / Izipay).
export async function onRequestPost({ request, env }) {
  try {
    const rawPayload = await request.json()
    const { sedeSlug, ...payload } = rawPayload || {}
    const order = await rpc(env, 'web_reserve_order', { p_payload: payload }, true, sedeSlug)
    const session = await initGatewaySession(env, order, sedeSlug)
    return json(session)
  } catch (e) {
    return error(e.message || 'No pudimos reservar el stock del pedido.', 400)
  }
}
