import { error, json } from '../../../server/util.js'
import { rpc, sendOrderEmail, trackUrlFor } from './_koravet.js'

// POST /api/tienda/simular-sandbox: simula aprobación de pago SOLO cuando la clínica está en Modo Pruebas (Sandbox).
export async function onRequestPost({ request, env }) {
  try {
    const { orderId, gateway = 'culqi', methodLabel = 'Tarjeta de prueba (Sandbox)' } = await request.json()
    if (!orderId) return error('Falta el ID del pedido.', 400)

    const runtime = await rpc(env, 'web_gateway_runtime')
    if (!runtime || runtime.gateway_mode !== 'test') {
      return error('La simulación Sandbox solo está permitida en Modo Pruebas.', 403)
    }

    const gw = gateway === 'izipay' || gateway === 'culqi' ? gateway : 'test_sim'
    const ref = `TEST-${crypto.randomUUID().replace(/-/g, '').slice(0, 10).toUpperCase()}`
    const confirmed = await rpc(env, 'web_confirm_order_payment', {
      p_order_id: orderId,
      p_gateway: gw,
      p_reference: ref,
      p_method_label: methodLabel,
    })

    const emailResult = await sendOrderEmail(env, request.url, runtime, confirmed).catch(() => ({ sent: false }))
    return json({ ok: true, order: confirmed, trackUrl: trackUrlFor(request.url, confirmed), email: emailResult })
  } catch (e) {
    return error(e.message || 'No se pudo confirmar la prueba Sandbox.', 400)
  }
}
