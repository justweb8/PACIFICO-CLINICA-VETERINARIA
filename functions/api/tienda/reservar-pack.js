import { error, json } from '../../../server/util.js'
import { initGatewaySession, rpc } from './_koravet.js'

// POST /api/tienda/reservar-pack: crea un pedido web temporal de Pack/Plan de salud y prepara Culqi / Izipay.
export async function onRequestPost({ request, env }) {
  try {
    const rawPayload = await request.json()
    const { sedeSlug, ...payload } = rawPayload || {}
    const order = await rpc(env, 'web_reserve_pack', { p_payload: payload }, true, sedeSlug)
    const session = await initGatewaySession(env, order, sedeSlug)
    return json(session)
  } catch (e) {
    return error(e.message || 'No pudimos iniciar la compra del pack.', 400)
  }
}
