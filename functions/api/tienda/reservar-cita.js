import { error, json } from '../../../server/util.js'
import { initGatewaySession, rpc, sendOrderEmail } from './_koravet.js'

// POST /api/tienda/reservar-cita: separa horario sin cruce, crea orden/cita pendiente e inicia Culqi/Izipay si requiere pago.
export async function onRequestPost({ request, env }) {
  try {
    const rawPayload = await request.json()
    const { sedeSlug, ...payload } = rawPayload || {}
    const order = await rpc(env, 'web_reserve_booking', { p_payload: payload }, true, sedeSlug)

    if (Number(order?.total || 0) <= 0 && order?.payment_status === 'paid') {
      const runtime = await rpc(env, 'web_gateway_runtime', {}, true, sedeSlug).catch(() => null)
      const email = await sendOrderEmail(env, request.url, runtime, order).catch((err) => ({
        sent: false,
        error: String(err?.message || err),
      }))
      return json({ order, gateway: 'none', gatewayReady: false, bookingFree: true, email })
    }

    const session = await initGatewaySession(env, order, sedeSlug)
    return json(session)
  } catch (e) {
    return error(e.message || 'No pudimos separar el horario para tu cita.', 400)
  }
}
