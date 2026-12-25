export const soloLetras = (v) => String(v || '').replace(/[^A-Za-zÁÉÍÓÚáéíóúÑñÜü\s]/g, '')
export const soloRazonSocial = (v) => String(v || '').replace(/[^A-Za-zÁÉÍÓÚáéíóúÑñÜü0-9\s.,&\-/()]/g, '')
export const soloCorreo = (v) => String(v || '').replace(/[^A-Za-z0-9@._+-]/g, '')
export const soloNumeros = (v, max = 12) => String(v || '').replace(/\D/g, '').slice(0, max)
export const soloAlfanum = (v) => String(v || '').replace(/[^A-Za-zÁÉÍÓÚáéíóúÑñÜü0-9\s.,#\-/°()?!:;]/g, '')

export function formatoMinutero(secs) {
  const s = Math.max(0, Number(secs) || 0)
  const mm = String(Math.floor(s / 60)).padStart(2, '0')
  const ss = String(s % 60).padStart(2, '0')
  return `${mm}:${ss}`
}

export function loadScript(src, attrs = {}) {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`)
    if (existing) return resolve(existing)
    const s = document.createElement('script')
    s.src = src
    s.async = true
    for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, v)
    s.onload = () => resolve(s)
    s.onerror = () => reject(new Error(`No se pudo cargar ${src}`))
    document.head.appendChild(s)
  })
}

export function loadCss(href) {
  if (document.querySelector(`link[href="${href}"]`)) return
  const l = document.createElement('link')
  l.rel = 'stylesheet'
  l.href = href
  document.head.appendChild(l)
}

export async function consultarDocApi({ docType, docNum, sedeSlug }) {
  const clean = soloNumeros(docNum, docType === '6' ? 11 : 8)
  const r = await fetch('/api/tienda/documento', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ type: docType, number: clean, sedeSlug: sedeSlug || undefined }),
  })
  const d = await r.json()
  if (!r.ok || !d?.doc) throw new Error(d?.error || 'No encontramos ese documento.')
  return d.doc
}

export async function cobrarCulqiConReserva({ reserva, tarjeta, email, sedeSlug }) {
  const num = tarjeta.numero.replace(/\D/g, '')
  const cvv = tarjeta.cvv.replace(/\D/g, '')
  const mes = tarjeta.mes.replace(/\D/g, '').padStart(2, '0')
  let anio = tarjeta.anio.replace(/\D/g, '')
  if (anio.length === 2) anio = `20${anio}`

  if (num.length < 13 || num.length > 16) throw new Error('Ingresa un número de tarjeta válido (13 a 16 dígitos).')
  if (!/^(0[1-9]|1[0-2])$/.test(mes) || anio.length !== 4) throw new Error('Ingresa mes (MM) y año (AAAA) válidos.')
  if (cvv.length < 3 || cvv.length > 4) throw new Error('Ingresa el código CVV (3 o 4 dígitos).')

  let tokenId = null
  try {
    const tokRes = await fetch('https://secure.culqi.com/v2/tokens', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${reserva.publicKey}`,
      },
      body: JSON.stringify({
        card_number: num,
        cvv,
        expiration_month: mes,
        expiration_year: anio,
        email: email.trim(),
      }),
    })
    const tokJson = await tokRes.json().catch(() => null)
    if (!tokRes.ok || !tokJson?.id) {
      throw new Error(tokJson?.user_message || tokJson?.merchant_message || 'Culqi no aceptó los datos de la tarjeta.')
    }
    tokenId = tokJson.id
  } catch (directErr) {
    if (directErr instanceof TypeError) {
      tokenId = null
    } else {
      throw directErr
    }
  }

  const r = await fetch('/api/tienda/pagar-culqi', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      orderId: reserva.order.id,
      orderCode: reserva.order.order_code,
      trackToken: reserva.order.track_token,
      tokenId,
      card: tokenId ? undefined : { card_number: num, cvv, expiration_month: mes, expiration_year: anio },
      email: email.trim(),
      sedeSlug: sedeSlug || undefined,
    }),
  })
  const d = await r.json()
  if (!r.ok || !d.ok) throw new Error(d?.error || 'El pago fue rechazado por Culqi.')
  return d.order
}

export async function montarFormularioIzipay({ resData, sedeSlug, pagandoRef, onStart, onSuccess, onError, onFinally }) {
  loadCss('https://static.micuentaweb.pe/static/js/krypton-client/V4.0/ext/classic.css')
  await loadScript('https://static.micuentaweb.pe/static/js/krypton-client/V4.0/stable/kr-payment-form.min.js', {
    'kr-public-key': resData.publicKey,
    'kr-language': 'es-Es',
  })
  await loadScript('https://static.micuentaweb.pe/static/js/krypton-client/V4.0/ext/classic.js')
  const KR = window.KR
  if (!KR) throw new Error('El formulario de Izipay no cargó.')
  await KR.setFormToken(resData.formToken)
  KR.onSubmit(async (paymentData) => {
    if (pagandoRef.current) return false
    pagandoRef.current = true
    onStart()
    try {
      const r = await fetch('/api/tienda/pagar-izipay', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          orderId: resData.order.id,
          orderCode: resData.order.order_code,
          trackToken: resData.order.track_token,
          rawClientAnswer: paymentData.rawClientAnswer,
          krHash: paymentData.hash,
          sedeSlug: sedeSlug || undefined,
        }),
      })
      const d = await r.json()
      if (!r.ok || !d.ok) throw new Error(d?.error || 'No se pudo aprobar el pago Izipay.')
      await onSuccess(d.order)
    } catch (e) {
      pagandoRef.current = false
      onError(e)
    } finally {
      onFinally()
    }
    return false
  })
}
