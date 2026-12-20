import { error, json } from '../../../server/util.js'
import { rpc, sendOrderEmail, trackUrlFor } from './_koravet.js'

// POST /api/tienda/pagar-culqi: ejecuta el cargo real en Culqi v2 (Pruebas o Producción) y confirma en KoraVet.
export async function onRequestPost({ request, env }) {
  try {
    const { orderId, orderCode, trackToken, tokenId, culqiOrderId, email } = await request.json()
    if (!orderId || !orderCode || !trackToken || (!tokenId && !culqiOrderId)) {
      return error('Faltan datos del pago Culqi.', 400)
    }

    const tracked = await rpc(env, 'web_track_order', { p_order_code: orderCode, p_track_token: trackToken }, false)
    if (!tracked || tracked.id !== orderId) return error('Pedido no válido o vencido.', 404)
    if (tracked.payment_status === 'paid') {
      return json({ ok: true, order: tracked, trackUrl: trackUrlFor(request.url, tracked), email: { sent: false, reason: 'already_paid' } })
    }

    const runtime = await rpc(env, 'web_gateway_runtime')
    if (!runtime?.culqi_secret_key) return error('Falta la llave secreta de Culqi en KoraVet.', 400)

    if (culqiOrderId && !tokenId) {
      const ordRes = await fetch(`https://api.culqi.com/v2/orders/${encodeURIComponent(culqiOrderId)}`, {
        headers: { authorization: `Bearer ${runtime.culqi_secret_key}` },
      })
      const culqiOrd = await ordRes.json().catch(() => null)
      if (!ordRes.ok || culqiOrd?.state !== 'paid') {
        return error('La orden Culqi aún no figura como pagada.', 402)
      }
      const confirmed = await rpc(env, 'web_confirm_order_payment', {
        p_order_id: orderId,
        p_gateway: 'culqi',
        p_reference: String(culqiOrd.id),
        p_method_label: 'Culqi (Yape / Billetera)',
      })
      const emailResult = await sendOrderEmail(env, request.url, runtime, confirmed).catch(() => ({ sent: false }))
      return json({ ok: true, order: confirmed, trackUrl: trackUrlFor(request.url, confirmed), email: emailResult })
    }

    const culqiRes = await fetch('https://api.culqi.com/v2/charges', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${runtime.culqi_secret_key}`,
      },
      body: JSON.stringify({
        amount: Math.round(Number(tracked.total) * 100),
        currency_code: tracked.currency || 'PEN',
        email: email || tracked.customer_email || 'cliente@correo.com',
        source_id: tokenId,
        description: `Pedido ${tracked.order_code}`,
        metadata: { order_id: tracked.id, order_code: tracked.order_code },
      }),
    })

    const charge = await culqiRes.json().catch(() => null)
    const approved = culqiRes.ok && charge?.object === 'charge' && (charge?.outcome?.type === 'venta_exitosa' || String(charge?.id || '').startsWith('chr_'))
    if (!approved) {
      await rpc(env, 'web_cancel_pending_order', { p_order_id: orderId }).catch(() => {})
      return error(charge?.user_message || charge?.merchant_message || 'El pago fue rechazado por Culqi.', 402)
    }

    const brand = charge?.source?.iin?.card_brand || charge?.source?.type || 'Tarjeta / Yape'
    const label = `Culqi (${brand})`
    const confirmed = await rpc(env, 'web_confirm_order_payment', {
      p_order_id: orderId,
      p_gateway: 'culqi',
      p_reference: String(charge.id || tokenId),
      p_method_label: label,
    })

    const emailResult = await sendOrderEmail(env, request.url, runtime, confirmed).catch(() => ({ sent: false }))
    return json({ ok: true, order: confirmed, trackUrl: trackUrlFor(request.url, confirmed), email: emailResult })
  } catch (e) {
    return error(e.message || 'No pudimos completar el cobro con Culqi.', 500)
  }
}
