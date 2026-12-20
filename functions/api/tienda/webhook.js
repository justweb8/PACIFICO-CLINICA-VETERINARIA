import { error, iguales, json } from '../../../server/util.js'
import { hmacHex, rpc, sendOrderEmail } from './_koravet.js'

// POST /api/tienda/webhook: recibe notificaciones asíncronas IPN/Webhook de Culqi e Izipay.
export async function onRequestPost({ request, env }) {
  try {
    const sede = new URL(request.url).searchParams.get('sede')
    const runtime = await rpc(env, 'web_gateway_runtime', {}, true, sede)
    if (!runtime) return error('Tienda no configurada.', 403)

    const ct = request.headers.get('content-type') || ''
    const raw = await request.text()

    // Caso 1: IPN de Izipay (kr-answer + kr-hash firmado con password/secret REST)
    if (ct.includes('application/x-www-form-urlencoded') || raw.includes('kr-answer=')) {
      const form = new URLSearchParams(raw)
      const krAnswer = form.get('kr-answer') || ''
      const krHash = (form.get('kr-hash') || '').toLowerCase()
      const key = form.get('kr-hash-key') === 'sha256_hmac' ? runtime.izipay_hmac_key : runtime.izipay_secret_key
      if (!krAnswer || !krHash || !key) return error('IPN Izipay incompleto.', 400)
      const expected = await hmacHex(key, krAnswer)
      if (!iguales(expected, krHash)) return error('Firma IPN Izipay inválida.', 403)

      const answer = JSON.parse(krAnswer)
      const orderId = answer?.customer?.reference
      if (answer?.orderStatus === 'PAID' && orderId) {
        const tx = answer?.transactions?.[0]
        const confirmed = await rpc(env, 'web_confirm_order_payment', {
          p_order_id: orderId,
          p_gateway: 'izipay',
          p_reference: String(tx?.uuid || answer?.orderDetails?.orderId || 'IPN'),
          p_method_label: 'Izipay Webhook',
        }, true, sede)
        await sendOrderEmail(env, request.url, runtime, confirmed).catch(() => {})
      }
      return json({ ok: true })
    }

    // Caso 2: Webhook de Culqi (re-consulta directa a GET /v2/charges/:id usando llave secreta)
    const body = raw ? JSON.parse(raw) : {}
    if (runtime.culqi_webhook_secret) {
      const sentSecret = request.headers.get('x-culqi-signature') || request.headers.get('authorization') || ''
      if (sentSecret && !iguales(sentSecret.replace(/^Bearer\s+/i, ''), runtime.culqi_webhook_secret)) {
        return error('Firma Webhook Culqi no válida.', 403)
      }
    }

    const chargeId = body?.data?.id || body?.id
    if (chargeId && String(chargeId).startsWith('chr_') && runtime.culqi_secret_key) {
      const verifyRes = await fetch(`https://api.culqi.com/v2/charges/${encodeURIComponent(chargeId)}`, {
        headers: { authorization: `Bearer ${runtime.culqi_secret_key}` },
      })
      const charge = await verifyRes.json().catch(() => null)
      const orderId = charge?.metadata?.order_id
      if (verifyRes.ok && charge?.outcome?.type === 'venta_exitosa' && orderId) {
        const confirmed = await rpc(env, 'web_confirm_order_payment', {
          p_order_id: orderId,
          p_gateway: 'culqi',
          p_reference: String(charge.id),
          p_method_label: 'Culqi Webhook',
        }, true, sede)
        await sendOrderEmail(env, request.url, runtime, confirmed).catch(() => {})
      }
    } else if (chargeId && String(chargeId).startsWith('ord_') && runtime.culqi_secret_key) {
      const verifyRes = await fetch(`https://api.culqi.com/v2/orders/${encodeURIComponent(chargeId)}`, {
        headers: { authorization: `Bearer ${runtime.culqi_secret_key}` },
      })
      const culqiOrd = await verifyRes.json().catch(() => null)
      const orderId = culqiOrd?.metadata?.order_id
      if (verifyRes.ok && culqiOrd?.state === 'paid' && orderId) {
        const confirmed = await rpc(env, 'web_confirm_order_payment', {
          p_order_id: orderId,
          p_gateway: 'culqi',
          p_reference: String(culqiOrd.id),
          p_method_label: 'Culqi Yape / Billetera',
        }, true, sede)
        await sendOrderEmail(env, request.url, runtime, confirmed).catch(() => {})
      }
    }

    return json({ ok: true })
  } catch (e) {
    return error(e.message || 'Error procesando webhook.', 500)
  }
}
