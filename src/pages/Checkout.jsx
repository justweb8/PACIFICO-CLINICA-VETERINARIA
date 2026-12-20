import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { TIENDA_DEL_SISTEMA } from '../ajustes'
import { useCarrito } from '../components/Carrito'
import Icon from '../components/Icon'
import Seo from '../components/Seo'
import { CabeceraPagina } from '../components/ui'
import { useContenido } from '../contenido'

function loadScript(src, attrs = {}) {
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

function loadCss(href) {
  if (document.querySelector(`link[href="${href}"]`)) return
  const l = document.createElement('link')
  l.rel = 'stylesheet'
  l.href = href
  document.head.appendChild(l)
}

export function Component() {
  const nav = useNavigate()
  const { items, vaciar } = useCarrito()
  const { precio, productos, clinica, waLink } = useContenido()

  const lista = useMemo(() => productos.filter((p) => items[p.id]), [productos, items])
  const subtotal = useMemo(() => lista.reduce((s, p) => s + Number(p.precio) * items[p.id], 0), [lista, items])

  const [cfg, setCfg] = useState(null)
  const [loadingCfg, setLoadingCfg] = useState(true)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [reserva, setReserva] = useState(null) // { order, gateway, mode, publicKey, formToken, gatewayReady }
  const izipayRef = useRef(null)

  const [form, setForm] = useState({
    customer_name: '',
    customer_email: '',
    customer_phone: '',
    customer_doc_number: '',
    delivery_type: 'pickup',
    delivery_zone_id: '',
    delivery_address: '',
    delivery_reference: '',
    notes: '',
  })

  useEffect(() => {
    if (!TIENDA_DEL_SISTEMA) {
      setLoadingCfg(false)
      return
    }
    fetch('/api/tienda/config', { headers: { accept: 'application/json' } })
      .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
      .then(({ ok, d }) => {
        if (!ok) throw new Error(d?.error || 'No pudimos cargar opciones de entrega.')
        setCfg(d)
        const defDeliv = d.pickup_enabled ? 'pickup' : 'delivery'
        const defZone = d.delivery_zones?.[0]?.id || ''
        setForm((prev) => ({
          ...prev,
          delivery_type: defDeliv,
          delivery_zone_id: prev.delivery_zone_id || defZone,
        }))
      })
      .catch((e) => setErr(e.message))
      .finally(() => setLoadingCfg(false))
  }, [])

  const zonas = cfg?.delivery_zones || []
  const zonaActiva = zonas.find((z) => z.id === form.delivery_zone_id) || zonas[0]
  const freeMin = cfg?.free_delivery_min != null ? Number(cfg.free_delivery_min) : null
  const deliveryFee =
    form.delivery_type !== 'delivery'
      ? 0
      : freeMin != null && subtotal >= freeMin
        ? 0
        : Number(zonaActiva?.fee || 0)
  const total = Math.round((subtotal + deliveryFee) * 100) / 100

  function irAPedido(ord) {
    vaciar()
    nav(`/pedido?codigo=${encodeURIComponent(ord.order_code)}&t=${encodeURIComponent(ord.track_token)}`)
  }

  async function iniciarCulqi(resData) {
    await loadScript('https://js.culqi.com/checkout-js')
    const Ctor = window.CulqiCheckout
    const pm = resData.culqiOrderId
      ? { tarjeta: true, yape: true, billetera: true, bancaMovil: false, agente: false, cuotealo: false }
      : { tarjeta: true, yape: false, billetera: false, bancaMovil: false, agente: false, cuotealo: false }

    const settings = {
      title: clinica.nombre,
      currency: 'PEN',
      amount: Math.round(Number(resData.order.total) * 100),
      ...(resData.culqiOrderId ? { order: resData.culqiOrderId } : {}),
    }
    const client = {
      email: form.customer_email.trim(),
    }
    const options = {
      lang: 'auto',
      installments: false,
      modal: true,
      paymentMethods: pm,
      paymentMethodsSort: Object.keys(pm),
    }

    let instance = null
    if (Ctor) {
      instance = new Ctor(resData.publicKey, {
        settings,
        client,
        options,
        appearance: { theme: 'default', menuType: 'sidebar' },
      })
    } else if (window.Culqi) {
      window.Culqi.publicKey = resData.publicKey
      window.Culqi.settings(settings)
      window.Culqi.options(options)
      instance = window.Culqi
    } else {
      throw new Error('Culqi no cargó correctamente.')
    }

    const handleCulqiAction = async () => {
      const C = instance
      if (C.token) {
        setBusy(true)
        setErr('')
        try {
          const r = await fetch('/api/tienda/pagar-culqi', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              orderId: resData.order.id,
              orderCode: resData.order.order_code,
              trackToken: resData.order.track_token,
              tokenId: C.token.id,
              email: form.customer_email,
            }),
          })
          const d = await r.json()
          if (!r.ok || !d.ok) throw new Error(d?.error || 'El pago fue rechazado.')
          C.close?.()
          irAPedido(d.order)
        } catch (e) {
          setErr(e.message)
          setReserva(null)
        } finally {
          setBusy(false)
        }
      } else if (C.order) {
        if (C.order.state === 'paid') {
          setBusy(true)
          setErr('')
          try {
            const r = await fetch('/api/tienda/pagar-culqi', {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({
                orderId: resData.order.id,
                orderCode: resData.order.order_code,
                trackToken: resData.order.track_token,
                culqiOrderId: C.order.id,
              }),
            })
            const d = await r.json()
            if (!r.ok || !d.ok) throw new Error(d?.error || 'No se pudo confirmar la orden Culqi.')
            C.close?.()
            irAPedido(d.order)
          } catch (e) {
            setErr(e.message)
          } finally {
            setBusy(false)
          }
        }
      } else if (C.error) {
        setErr(C.error.user_message || C.error.merchant_message || 'Error en Culqi.')
      }
    }

    instance.culqi = handleCulqiAction
    window.culqi = handleCulqiAction
    instance.open()
  }

  async function iniciarIzipay(resData) {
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
      setBusy(true)
      setErr('')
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
          }),
        })
        const d = await r.json()
        if (!r.ok || !d.ok) throw new Error(d?.error || 'No se pudo aprobar el pago Izipay.')
        irAPedido(d.order)
      } catch (e) {
        setErr(e.message)
      } finally {
        setBusy(false)
      }
      return false
    })
  }

  async function reservarYPagar(e) {
    e.preventDefault()
    if (lista.length === 0) return setErr('Tu carrito está vacío.')
    setBusy(true)
    setErr('')
    try {
      const docClean = form.customer_doc_number.replace(/\D/g, '')
      const docType = docClean.length === 11 ? '6' : docClean.length === 8 ? '1' : null
      const r = await fetch('/api/tienda/reservar', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          p_items_ignored: null,
          delivery_type: form.delivery_type,
          delivery_zone_id: zonaActiva?.id || null,
          delivery_address: form.delivery_type === 'delivery' ? form.delivery_address : null,
          delivery_reference: form.delivery_type === 'delivery' ? form.delivery_reference : null,
          customer_name: form.customer_name,
          customer_email: form.customer_email,
          customer_phone: form.customer_phone,
          customer_doc_type: docType,
          customer_doc_number: docClean || null,
          notes: form.notes,
          items: lista.map((p) => ({ item_id: p.id, quantity: items[p.id] })),
        }),
      })
      const d = await r.json()
      if (!r.ok) throw new Error(d?.error || 'No pudimos reservar tu stock.')
      setReserva(d)
      if (d.gatewayReady && d.gateway === 'culqi') {
        await iniciarCulqi(d)
      } else if (d.gatewayReady && d.gateway === 'izipay') {
        await iniciarIzipay(d)
      }
    } catch (ex) {
      setErr(ex.message)
    } finally {
      setBusy(false)
    }
  }

  async function simularSandbox(gw) {
    if (!reserva?.order?.id) return
    setBusy(true)
    setErr('')
    try {
      const r = await fetch('/api/tienda/simular-sandbox', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          orderId: reserva.order.id,
          gateway: gw || reserva.gateway || 'culqi',
          methodLabel: `${(gw || reserva.gateway) === 'izipay' ? 'Izipay' : 'Culqi'} Sandbox (Tarjeta de prueba)`,
        }),
      })
      const d = await r.json()
      if (!r.ok || !d.ok) throw new Error(d?.error || 'Error al simular pago Sandbox.')
      irAPedido(d.order)
    } catch (ex) {
      setErr(ex.message)
    } finally {
      setBusy(false)
    }
  }

  async function cancelarReservaActual() {
    if (!reserva?.order?.id) return
    setBusy(true)
    await fetch('/api/tienda/cancelar-reserva', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ orderId: reserva.order.id }),
    }).catch(() => {})
    setReserva(null)
    setBusy(false)
  }

  const pedidoWa =
    `Hola ${clinica.nombre}, quiero confirmar mi compra:\n` +
    lista.map((p) => `• ${items[p.id]} x ${p.nombre} (${precio(p.precio * items[p.id])})`).join('\n') +
    `\nEntrega: ${form.delivery_type === 'delivery' ? `Delivery Jaén (${form.delivery_address})` : 'Recojo en clínica'}\nTotal: ${precio(total)}`

  return (
    <>
      <Seo titulo={`Finalizar compra · ${clinica.nombre}`} descripcion="Completa tus datos y elige recojo en sede o delivery en Jaén." ruta="/checkout" />
      <CabeceraPagina etiqueta="Checkout seguro" titulo="Finalizar compra" texto="Ingresa tus datos para recibir tu código QR de recojo o rastrear tu delivery en Jaén." />
      <section className="seccion crema">
        <div className="contenedor">
          {loadingCfg ? (
            <p>Cargando opciones de pago y entrega...</p>
          ) : lista.length === 0 ? (
            <div className="checkout-card">
              <h2>Tu carrito está vacío</h2>
              <p>Agrega productos de nuestra tienda para continuar con la compra.</p>
              <Link className="btn btn-primario" to="/tienda">
                <span>Ir a la tienda</span>
                <Icon name="arrow" size={16} />
              </Link>
            </div>
          ) : (
            <div className="checkout-grid">
              <form className="checkout-card" onSubmit={reservarYPagar}>
                {cfg?.gateway_mode === 'test' && (
                  <p className="checkout-badge">Modo Pruebas (Sandbox) · Sin cobros reales</p>
                )}
                {err && <p className="checkout-error" role="alert">{err}</p>}

                <h2>1. Tus datos</h2>
                <div className="campo-grid">
                  <label className="campo">
                    <span>Nombres completos *</span>
                    <input
                      required
                      minLength={2}
                      value={form.customer_name}
                      onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
                      placeholder="Ej. María Pérez Torres"
                      disabled={Boolean(reserva)}
                    />
                  </label>
                  <label className="campo">
                    <span>Correo electrónico *</span>
                    <input
                      type="email"
                      required
                      value={form.customer_email}
                      onChange={(e) => setForm({ ...form, customer_email: e.target.value })}
                      placeholder="correo@ejemplo.com"
                      disabled={Boolean(reserva)}
                    />
                    <small>Aquí enviaremos tu comprobante, QR de recojo y enlace de rastreo.</small>
                  </label>
                  <label className="campo">
                    <span>Celular / WhatsApp *</span>
                    <input
                      required
                      minLength={6}
                      value={form.customer_phone}
                      onChange={(e) => setForm({ ...form, customer_phone: e.target.value })}
                      placeholder="942 000 000"
                      disabled={Boolean(reserva)}
                    />
                  </label>
                  <label className="campo">
                    <span>DNI o RUC (opcional)</span>
                    <input
                      value={form.customer_doc_number}
                      onChange={(e) => setForm({ ...form, customer_doc_number: e.target.value })}
                      placeholder="8 dígitos DNI u 11 RUC"
                      disabled={Boolean(reserva)}
                    />
                  </label>
                </div>

                <h2>2. Modalidad de entrega (solo {cfg?.delivery_city || 'Jaén'})</h2>
                <div className="radio-cards">
                  {(cfg?.pickup_enabled ?? true) && (
                    <label className={`radio-card ${form.delivery_type === 'pickup' ? 'on' : ''}`}>
                      <input
                        type="radio"
                        name="delivery_type"
                        checked={form.delivery_type === 'pickup'}
                        disabled={Boolean(reserva)}
                        onChange={() => setForm({ ...form, delivery_type: 'pickup' })}
                      />
                      <div>
                        <strong>Recoger en clínica · Gratis</strong>
                        <small>{cfg?.pickup_address || clinica.direccion}</small>
                        {cfg?.pickup_hours && <small>{cfg.pickup_hours}</small>}
                      </div>
                    </label>
                  )}
                  {(cfg?.delivery_enabled ?? true) && (
                    <label className={`radio-card ${form.delivery_type === 'delivery' ? 'on' : ''}`}>
                      <input
                        type="radio"
                        name="delivery_type"
                        checked={form.delivery_type === 'delivery'}
                        disabled={Boolean(reserva)}
                        onChange={() => setForm({ ...form, delivery_type: 'delivery' })}
                      />
                      <div>
                        <strong>Delivery solo en {cfg?.delivery_city || 'Jaén'}</strong>
                        <small>
                          {freeMin != null && subtotal >= freeMin
                            ? `Envío gratis por compras desde ${precio(freeMin)}`
                            : `Desde ${precio(zonas[0]?.fee || 5)} · Cobertura urbana en Jaén`}
                        </small>
                      </div>
                    </label>
                  )}
                </div>

                {form.delivery_type === 'delivery' && (
                  <div className="campo-grid">
                    {zonas.length > 0 && (
                      <label className="campo">
                        <span>Zona en {cfg?.delivery_city || 'Jaén'} *</span>
                        <select
                          value={zonaActiva?.id || ''}
                          disabled={Boolean(reserva)}
                          onChange={(e) => setForm({ ...form, delivery_zone_id: e.target.value })}
                        >
                          {zonas.map((z) => (
                            <option key={z.id} value={z.id}>
                              {z.name} ({precio(z.fee)})
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    <label className="campo">
                      <span>Dirección exacta en {cfg?.delivery_city || 'Jaén'} *</span>
                      <input
                        required
                        minLength={5}
                        value={form.delivery_address}
                        onChange={(e) => setForm({ ...form, delivery_address: e.target.value })}
                        placeholder="Ej. Calle Bolívar 420, Jaén"
                        disabled={Boolean(reserva)}
                      />
                    </label>
                    <label className="campo campo-full">
                      <span>Referencia para el repartidor (opcional)</span>
                      <input
                        value={form.delivery_reference}
                        onChange={(e) => setForm({ ...form, delivery_reference: e.target.value })}
                        placeholder="Ej. Casa verde frente al parque"
                        disabled={Boolean(reserva)}
                      />
                    </label>
                  </div>
                )}

                {!reserva ? (
                  <div className="checkout-acciones">
                    {cfg?.gateway_provider !== 'none' ? (
                      <button type="submit" className="btn btn-primario btn-ancho" disabled={busy}>
                        <span>{busy ? 'Reservando stock...' : `Continuar al pago · ${precio(total)}`}</span>
                        <Icon name="arrow" size={18} />
                      </button>
                    ) : (
                      <a className="btn btn-primario btn-ancho" href={waLink(pedidoWa)} target="_blank" rel="noopener noreferrer">
                        <span>Confirmar pedido por WhatsApp · {precio(total)}</span>
                        <Icon name="whatsapp" size={18} />
                      </a>
                    )}
                  </div>
                ) : (
                  <div className="checkout-pago-box">
                    <h3>
                      Stock reservado · Pedido {reserva.order.order_code}
                    </h3>
                    <p className="nota">
                      Tu stock queda apartado por {cfg?.reserve_minutes || 10} minutos mientras completas el pago.
                    </p>

                    {reserva.gatewayReady && reserva.gateway === 'izipay' && (
                      <div ref={izipayRef} className="izipay-wrap">
                        <div className="kr-embedded" />
                      </div>
                    )}

                    {reserva.gatewayReady && reserva.gateway === 'culqi' && (
                      <button type="button" className="btn btn-primario btn-ancho" disabled={busy} onClick={() => void iniciarCulqi(reserva)}>
                        <span>{busy ? 'Procesando...' : `Abrir Culqi para pagar ${precio(total)}`}</span>
                      </button>
                    )}

                    {reserva.mode === 'test' && (
                      <div className="sandbox-box">
                        <p>
                          <strong>Pruebas Sandbox:</strong>{' '}
                          {reserva.gatewayReady
                            ? 'También puedes simular la aprobación instantánea sin tarjeta externa:'
                            : 'Aún no pegaste las llaves Sandbox en KoraVet, puedes simular la compra de prueba:'}
                        </p>
                        <div className="sandbox-btns">
                          <button type="button" className="btn btn-secundario" disabled={busy} onClick={() => void simularSandbox('culqi')}>
                            <span>Simular pago aprobado (Culqi Sandbox)</span>
                          </button>
                          <button type="button" className="btn btn-secundario" disabled={busy} onClick={() => void simularSandbox('izipay')}>
                            <span>Simular pago aprobado (Izipay Sandbox)</span>
                          </button>
                        </div>
                      </div>
                    )}

                    <button type="button" className="link-simple" disabled={busy} onClick={() => void cancelarReservaActual()}>
                      Cambiar datos / cancelar reserva
                    </button>
                  </div>
                )}
              </form>

              <aside className="resumen-box">
                <h2>Resumen</h2>
                <ul>
                  {lista.map((p) => (
                    <li key={p.id}>
                      <span>
                        {items[p.id]} × {p.nombre}
                      </span>
                      <strong>{precio(p.precio * items[p.id])}</strong>
                    </li>
                  ))}
                </ul>
                <div className="resumen-linea">
                  <span>Subtotal</span>
                  <span>{precio(subtotal)}</span>
                </div>
                <div className="resumen-linea">
                  <span>{form.delivery_type === 'delivery' ? `Delivery (${zonaActiva?.name || 'Jaén'})` : 'Recojo en clínica'}</span>
                  <span>{deliveryFee === 0 ? 'Gratis' : precio(deliveryFee)}</span>
                </div>
                <div className="resumen-total">
                  <span>Total a pagar</span>
                  <strong>{precio(total)}</strong>
                </div>
              </aside>
            </div>
          )}
        </div>
      </section>
    </>
  )
}
