import { error, json } from '../../../server/util.js'
import { rpc } from './_koravet.js'

// POST /api/tienda/reservar: reserva stock temporalmente en KoraVet y prepara sesión de pasarela (Culqi / Izipay).
export async function onRequestPost({ request, env }) {
  try {
    const payload = await request.json()
    const order = await rpc(env, 'web_reserve_order', { p_payload: payload })
    const runtime = await rpc(env, 'web_gateway_runtime')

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
        await rpc(env, 'web_cancel_pending_order', { p_order_id: order.id }).catch(() => {})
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
      return json({
        order,
        gateway: 'culqi',
        mode,
        publicKey: runtime.culqi_public_key,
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
