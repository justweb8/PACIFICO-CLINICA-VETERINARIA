import { error, iguales, json } from '../../../server/util.js'
import { hmacHex, rpc, sendOrderEmail, trackUrlFor } from './_koravet.js'

// POST /api/tienda/pagar-izipay: valida firma HMAC-SHA256 de Izipay Krypton y confirma el pedido en KoraVet.
export async function onRequestPost({ request, env }) {
  try {
    const { orderId, orderCode, trackToken, rawClientAnswer, krHash, sedeSlug } = await request.json()
    if (!orderId || !orderCode || !trackToken || !rawClientAnswer || !krHash) {
      return error('Faltan datos de respuesta Izipay.', 400)
    }

    const tracked = await rpc(env, 'web_track_order', { p_order_code: orderCode, p_track_token: trackToken }, false, sedeSlug)
    if (!tracked || tracked.id !== orderId) return error('Pedido no válido o vencido.', 404)
    if (tracked.payment_status === 'paid') {
      return json({ ok: true, order: tracked, trackUrl: trackUrlFor(request.url, tracked), email: { sent: false, reason: 'already_paid' } })
    }

    const runtime = await rpc(env, 'web_gateway_runtime', {}, true, sedeSlug)
    if (!runtime?.izipay_hmac_key) return error('Falta la clave HMAC-SHA256 de Izipay en KoraVet.', 400)

    const expected = await hmacHex(runtime.izipay_hmac_key, rawClientAnswer)
    if (!iguales(expected, String(krHash).toLowerCase())) {
      return error('Firma de seguridad Izipay no válida.', 403)
    }

    const answer = JSON.parse(rawClientAnswer)
    if (answer?.orderStatus !== 'PAID' || answer?.orderDetails?.orderId !== tracked.order_code) {
      await rpc(env, 'web_cancel_pending_order', { p_order_id: orderId }, true, sedeSlug).catch(() => {})
      return error(`El pago en Izipay no fue aprobado (estado: ${answer?.orderStatus || 'desconocido'}).`, 402)
    }

    const tx = answer?.transactions?.[0]
    const label = `Izipay (${tx?.transactionDetails?.cardDetails?.effectiveBrand || tx?.paymentMethodType || 'Tarjeta / Yape'})`
    const confirmed = await rpc(env, 'web_confirm_order_payment', {
      p_order_id: orderId,
      p_gateway: 'izipay',
      p_reference: String(tx?.uuid || tracked.order_code),
      p_method_label: label,
    }, true, sedeSlug)

    const emailResult = await sendOrderEmail(env, request.url, runtime, confirmed).catch(() => ({ sent: false }))
    return json({ ok: true, order: confirmed, trackUrl: trackUrlFor(request.url, confirmed), email: emailResult })
  } catch (e) {
    return error(e.message || 'No pudimos validar el pago con Izipay.', 500)
  }
}
