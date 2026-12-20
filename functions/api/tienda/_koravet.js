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
  const isDelivery = order.delivery_type === 'delivery'
  const itemsHtml = (order.items || [])
    .map(
      (it) =>
        `<tr><td style="padding:6px 0;border-bottom:1px solid #eee">${it.quantity} × ${it.item_name}</td><td style="padding:6px 0;border-bottom:1px solid #eee;text-align:right">S/ ${Number(it.line_total).toFixed(2)}</td></tr>`,
    )
    .join('')

  const html = `
  <div style="font-family:system-ui,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#1e293b">
    <h2 style="margin:0 0 8px;color:#0d7377">¡Pedido confirmado! · ${order.order_code}</h2>
    <p style="margin:0 0 16px;color:#475569">Hola <strong>${order.customer_name}</strong>, recibimos tu pago en <strong>${runtime.clinic_name || 'Clínica Veterinaria'}</strong>.</p>
    <div style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:12px;padding:12px 16px;margin-bottom:16px">
      <strong style="color:#065f46">PAGADO ONLINE · S/ ${Number(order.total).toFixed(2)}</strong>
      <div style="font-size:13px;color:#047857;margin-top:4px">${order.payment_method_label || 'Pago online'}</div>
    </div>
    <p style="margin:0 0 8px"><strong>Entrega:</strong> ${
      isDelivery
        ? `Delivery en ${order.delivery_city || 'Jaén'} (${order.delivery_zone || ''}) — ${order.delivery_address || ''}`
        : `Recoger en clínica${order.pickup_address ? ` (${order.pickup_address})` : ''}`
    }</p>
    ${
      !isDelivery
        ? `<p style="margin:0 0 16px;padding:12px;background:#f8fafc;border-radius:10px;border:1px dashed #94a3b8">Presenta tu código <strong>${order.order_code}</strong> o abre el enlace abajo para mostrar tu <strong>código QR</strong> en recepción.</p>`
        : ''
    }
    ${order.notes ? `<p style="margin:0 0 12px"><strong>Detalle indicado:</strong> ${order.notes}</p>` : ''}
    <table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:14px">${itemsHtml}</table>
    <p style="margin:20px 0">
      <a href="${trackUrl}" style="display:inline-block;background:#0d9488;color:#fff;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:999px">
        ${isDelivery ? 'Rastrear mi pedido en vivo' : 'Ver mi código QR de recojo'}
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
      subject: `Confirmación de pedido ${order.order_code} · ${runtime.clinic_name || 'Clínica Veterinaria'}`,
      html,
    }),
  })
  return { sent: r.ok, status: r.status }
}
