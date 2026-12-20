import { error, json } from '../../../server/util.js'
import { rpc } from './_koravet.js'

// POST /api/tienda/reservar: reserva stock temporalmente en KoraVet y prepara sesión de pasarela (Culqi / Izipay).
export async function onRequestPost({ request, env }) {
  try {
    const rawPayload = await request.json()
    const { sedeSlug, ...payload } = rawPayload || {}
    const order = await rpc(env, 'web_reserve_order', { p_payload: payload }, true, sedeSlug)
    const runtime = await rpc(env, 'web_gateway_runtime', {}, true, sedeSlug)

    const provider = runtime?.gateway_provider || 'none'
    const mode = runtime?.gateway_mode || 'test'

    if (provider === 'izipay' && runtime?.izipay_merchant_code && runtime?.izipay_public_key && runtime?.izipay_secret_key) {
      const auth = btoa(`${runtime.izipay_merchant_code}:${runtime.izipay_secret_key}`)
      const izRes = await fetch('https://api.micuentaweb.pe/api-payment/V4/Charge/CreatePayment', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Basic ${auth}`,
        },
        body: JSON.stringify({
          amount: Math.round(Number(order.total) * 100),
          currency: order.currency || 'PEN',
          orderId: order.order_code,
          customer: {
            email: order.customer_email,
            reference: order.id,
            billingDetails: { firstName: order.customer_name, phoneNumber: order.customer_phone },
          },
        }),
      })
      const izJson = await izRes.json().catch(() => null)
      if (!izRes.ok || izJson?.status !== 'SUCCESS' || !izJson?.answer?.formToken) {
        await rpc(env, 'web_cancel_pending_order', { p_order_id: order.id }, true, sedeSlug).catch(() => {})
        return error(izJson?.answer?.errorMessage || 'Izipay no pudo iniciar el formulario de pago.', 502)
      }
      return json({
        order,
        gateway: 'izipay',
        mode,
        publicKey: runtime.izipay_public_key,
        formToken: izJson.answer.formToken,
        gatewayReady: true,
      })
    }

    if (provider === 'culqi' && runtime?.culqi_public_key && runtime?.culqi_secret_key) {
      let culqiOrderId = null
      try {
        const nameParts = String(order.customer_name || 'Cliente Web').trim().split(/\s+/)
        const firstName = nameParts[0] || 'Cliente'
        const lastName = nameParts.slice(1).join(' ') || 'Web'
        const ordRes = await fetch('https://api.culqi.com/v2/orders', {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${runtime.culqi_secret_key}`,
          },
          body: JSON.stringify({
            amount: Math.round(Number(order.total) * 100),
            currency_code: order.currency || 'PEN',
            description: `Pedido ${order.order_code}`.slice(0, 80),
            order_number: `${order.order_code}-${Date.now().toString(36).slice(-4)}`,
            client_details: {
              first_name: firstName,
              last_name: lastName,
              email: order.customer_email,
              phone_number: String(order.customer_phone || '999999999').replace(/\D/g, '').slice(-9) || '999999999',
            },
            expiration_date: Math.floor(Date.now() / 1000) + 600,
            confirm: true,
            metadata: { order_id: order.id, order_code: order.order_code },
          }),
        })
        const ordJson = await ordRes.json().catch(() => null)
        if (ordRes.ok && ordJson?.id) culqiOrderId = ordJson.id
      } catch {
        culqiOrderId = null
      }
      return json({
        order,
        gateway: 'culqi',
        mode,
        publicKey: runtime.culqi_public_key,
        culqiOrderId,
        gatewayReady: true,
      })
    }

    return json({
      order,
      gateway: provider,
      mode,
      gatewayReady: false,
    })
  } catch (e) {
    return error(e.message || 'No pudimos reservar el stock del pedido.', 400)
  }
}
