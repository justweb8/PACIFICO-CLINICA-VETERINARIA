import { SISTEMA_CLAVE, SISTEMA_URL, TIENDA_CODIGO, TIENDA_DEL_SISTEMA } from '../../../src/ajustes.js'

const enc = new TextEncoder()

async function postRpc(fn, payload) {
  const res = await fetch(`${SISTEMA_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      apikey: SISTEMA_CLAVE,
      authorization: `Bearer ${SISTEMA_CLAVE}`,
    },
    body: JSON.stringify(payload),
  })
  const text = await res.text()
  let parsed = null
  try {
    parsed = text ? JSON.parse(text) : null
  } catch {
    parsed = null
  }
  if (!res.ok) {
    throw new Error(parsed?.message || parsed?.error || `Error KoraVet (${res.status})`)
  }
  return parsed
}

export async function listBranches(env) {
  if (!TIENDA_DEL_SISTEMA || !TIENDA_CODIGO || !env.SISTEMA_CLAVE_WEB) return null
  return postRpc('web_clinic_branches', { p_slug: TIENDA_CODIGO, p_token: env.SISTEMA_CLAVE_WEB })
}

export async function resolveSlug(env, requestedSlug) {
  if (!TIENDA_DEL_SISTEMA || !TIENDA_CODIGO) throw new Error('La tienda conectada no está activa.')
  const clean = String(requestedSlug || '').trim().toLowerCase()
  if (!clean || clean === TIENDA_CODIGO.toLowerCase()) return TIENDA_CODIGO
  const info = await listBranches(env)
  const allowed = (info?.branches || []).find((b) => String(b.slug || '').toLowerCase() === clean)
  if (!allowed) throw new Error('La sede seleccionada no pertenece a esta clínica.')
  return allowed.slug
}

export async function rpc(env, fn, body = {}, includeSecret = true, requestedSlug = null) {
  if (!TIENDA_DEL_SISTEMA || !TIENDA_CODIGO) throw new Error('La tienda conectada no está activa.')
  const clave = env.SISTEMA_CLAVE_WEB
  if (includeSecret && !clave) throw new Error('Falta la variable secreta SISTEMA_CLAVE_WEB en Cloudflare.')

  const slug = await resolveSlug(env, requestedSlug)
  const payload = includeSecret ? { p_slug: slug, p_token: clave, ...body } : { p_slug: slug, ...body }
  return postRpc(fn, payload)
}

export async function hmacHex(secret, message) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message))
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, '0')).join('')
}

export function trackUrlFor(requestUrl, order) {
  const origin = new URL(requestUrl).origin
  return `${origin}/pedido?codigo=${encodeURIComponent(order.order_code)}&t=${encodeURIComponent(order.track_token)}`
}

export async function sendOrderEmail(env, requestUrl, runtime, order) {
  if (!runtime?.notify_email) return { sent: false, reason: 'disabled' }
  if (!env.RESEND_API_KEY) return { sent: false, reason: 'no_resend_key' }

  const trackUrl = trackUrlFor(requestUrl, order)
  const pdfUrl = `${trackUrl}&pdf=1`
  const isPack = order.order_kind === 'pack'
  const isBooking = order.order_kind === 'booking'
  const isDelivery = !isPack && !isBooking && order.delivery_type === 'delivery'
  const bookingFecha = isBooking && order.booking_start_at
    ? new Date(order.booking_start_at).toLocaleString('es-PE', {
        timeZone: 'America/Lima',
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : ''
  const inv = order.invoice
  const invDocType = inv?.document_type || order.requested_doc_type || '00'
  const invTitle =
    invDocType === '01'
      ? 'Factura Electrónica'
      : invDocType === '03'
        ? 'Boleta de Venta Electrónica'
        : 'Comprobante de Venta'
  const invBtn =
    invDocType === '01'
      ? 'Descargar Factura (PDF)'
      : invDocType === '03'
        ? 'Descargar Boleta (PDF)'
        : 'Descargar Comprobante (PDF)'
  const invDocLabel =
    inv?.customer_doc_type === '6' || (order.customer_doc_number || '').length === 11 ? 'RUC' : 'DNI'
  const itemsHtml = (order.items || [])
    .map(
      (it) =>
        `<tr><td style="padding:6px 0;border-bottom:1px solid #eee">${it.quantity} × ${it.item_name}</td><td style="padding:6px 0;border-bottom:1px solid #eee;text-align:right">S/ ${Number(it.line_total).toFixed(2)}</td></tr>`,
    )
    .join('')

  const invoiceHtml = inv
    ? `<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:12px;padding:12px 16px;margin-bottom:16px;font-size:13px">
         <div style="font-weight:700;color:#0f172a">${invTitle} · ${inv.label}</div>
         ${inv.company_ruc ? `<div style="color:#475569;margin-top:2px">Emisor: ${inv.company_name} (RUC ${inv.company_ruc})</div>` : ''}
         ${order.customer_doc_number ? `<div style="color:#475569;margin-top:2px">${invDocLabel}: ${order.customer_doc_number}</div>` : ''}
         ${(inv.customer_address || order.customer_address) ? `<div style="color:#475569;margin-top:2px">Dirección: ${inv.customer_address || order.customer_address}</div>` : ''}
       </div>`
    : ''

  const html = `
  <div style="font-family:system-ui,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#1e293b">
    <h2 style="margin:0 0 8px;color:#203549">¡${isPack ? 'Pack confirmado' : isBooking ? 'Cita confirmada' : 'Pedido confirmado'}! · ${order.order_code}</h2>
    <p style="margin:0 0 16px;color:#475569">Hola <strong>${order.customer_name}</strong>, ${Number(order.total) > 0 ? 'recibimos tu pago' : 'registramos tu reserva'} en <strong>${runtime.clinic_name || 'Clínica Veterinaria'}</strong>.</p>
    <div style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:12px;padding:12px 16px;margin-bottom:16px">
      <strong style="color:#065f46">${
        isBooking && Number(order.booking_balance_due || 0) > 0
          ? `ADELANTO PAGADO · S/ ${Number(order.total).toFixed(2)} (Saldo en clínica: S/ ${Number(order.booking_balance_due).toFixed(2)})`
          : `PAGADO ONLINE · S/ ${Number(order.total).toFixed(2)}`
      }</strong>
      <div style="font-size:13px;color:#047857;margin-top:4px">${order.payment_method_label || 'Reserva confirmada'}</div>
    </div>
    ${invoiceHtml}
    ${
      isBooking
        ? `<div style="margin:0 0 16px;padding:12px 16px;background:#f0f9ff;border-radius:10px;border:1px solid #bae6fd">
             <p style="margin:0 0 6px"><strong>Servicio:</strong> ${order.booking_type_name || 'Cita veterinaria'}</p>
             <p style="margin:0 0 6px"><strong>Fecha y hora:</strong> ${bookingFecha}</p>
             <p style="margin:0 0 6px"><strong>Mascota:</strong> ${order.pet_name || 'Mascota'}${order.pet_species_name ? ` (${order.pet_species_name})` : ''}</p>
             <p style="margin:0"><strong>Sede:</strong> ${order.subsidiary_name || ''}${order.pickup_address ? ` (${order.pickup_address})` : ''}</p>
           </div>`
        : isPack
        ? `<p style="margin:0 0 8px"><strong>Mascota indicada:</strong> ${order.pet_name || 'Por asignar'}${order.pet_species_name ? ` (${order.pet_species_name})` : ''}</p>
           <p style="margin:0 0 16px;padding:12px;background:#f8fafc;border-radius:10px;border:1px dashed #94a3b8">${
             order.linked_pet_name
               ? `¡Tu pack ya quedó activo en la ficha de <strong>${order.linked_pet_name}</strong>!`
               : `Presenta tu DNI o el código <strong>${order.order_code}</strong> / QR en recepción para vincular el pack a tu mascota.`
           }</p>`
        : `<p style="margin:0 0 8px"><strong>Entrega:</strong> ${
            isDelivery
              ? `Delivery en ${order.delivery_city || 'Jaén'} (${order.delivery_zone || ''}) — ${order.delivery_address || ''}`
              : `Recoger en clínica${order.pickup_address ? ` (${order.pickup_address})` : ''}`
          }</p>
          ${
            !isDelivery
              ? `<p style="margin:0 0 16px;padding:12px;background:#f8fafc;border-radius:10px;border:1px dashed #94a3b8">Presenta tu código <strong>${order.order_code}</strong> o abre el enlace abajo para mostrar tu <strong>código QR</strong> en recepción.</p>`
              : ''
          }`
    }
    ${order.notes ? `<p style="margin:0 0 12px"><strong>Detalle indicado:</strong> ${order.notes}</p>` : ''}
    <table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:14px">${itemsHtml}</table>
    <p style="margin:20px 0">
      <a href="${trackUrl}" style="display:inline-block;background:#2d465f;color:#fff;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:999px;margin-right:8px;margin-bottom:8px">
        ${isBooking ? 'Ver mi cita y código QR' : isPack ? 'Ver estado y QR de mi pack' : isDelivery ? 'Rastrear mi pedido en vivo' : 'Ver mi código QR de recojo'}
      </a>
      <a href="${pdfUrl}" style="display:inline-block;background:#0f172a;color:#fff;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:999px;margin-bottom:8px">
        ${invBtn}
      </a>
    </p>
  </div>`

  const fromName = runtime.email_from_name || runtime.clinic_name || 'Tienda Veterinaria'
  const fromAddr = env.RESEND_FROM || 'onboarding@resend.dev'
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${env.RESEND_API_KEY}`,
    },
    body: JSON.stringify({
      from: `${fromName} <${fromAddr}>`,
      to: [order.customer_email],
      reply_to: runtime.email_reply_to || undefined,
      subject: `${isBooking ? 'Confirmación de cita' : isPack ? 'Confirmación de pack' : 'Confirmación de pedido'} ${order.order_code} · ${runtime.clinic_name || 'Clínica Veterinaria'}`,
      html,
    }),
  })
  return { sent: r.ok, status: r.status }
}

/** Inicializa la sesión de Culqi o Izipay para un pedido o pack reservado. */
export async function initGatewaySession(env, order, sedeSlug) {
  const runtime = await rpc(env, 'web_gateway_runtime', {}, true, sedeSlug)
  const provider = runtime?.gateway_provider || 'none'
  const mode = runtime?.gateway_mode || 'test'

  if (provider === 'izipay' && runtime?.izipay_merchant_code && runtime?.izipay_public_key && runtime?.izipay_secret_key) {
    const auth = btoa(`${runtime.izipay_merchant_code}:${runtime.izipay_secret_key}`)
    const izRes = await fetch('https://api.micuentaweb.pe/api-payment/V4/Charge/CreatePayment', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Basic ${auth}` },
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
      throw new Error(izJson?.answer?.errorMessage || 'Izipay no pudo iniciar el formulario de pago.')
    }
    return { order, gateway: 'izipay', mode, publicKey: runtime.izipay_public_key, formToken: izJson.answer.formToken, gatewayReady: true }
  }

  if (provider === 'culqi' && runtime?.culqi_public_key && runtime?.culqi_secret_key) {
    let culqiOrderId = null
    try {
      const nameParts = String(order.customer_name || 'Cliente Web').trim().split(/\s+/)
      const firstName = nameParts[0] || 'Cliente'
      const lastName = nameParts.slice(1).join(' ') || 'Web'
      const ordRes = await fetch('https://api.culqi.com/v2/orders', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${runtime.culqi_secret_key}` },
        body: JSON.stringify({
          amount: Math.round(Number(order.total) * 100),
          currency_code: order.currency || 'PEN',
          description: `${order.order_kind === 'booking' ? 'Cita' : order.order_kind === 'pack' ? 'Pack' : 'Pedido'} ${order.order_code}`.slice(0, 80),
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
    return { order, gateway: 'culqi', mode, publicKey: runtime.culqi_public_key, culqiOrderId, gatewayReady: true }
  }

  return { order, gateway: provider, mode, gatewayReady: false }
}
