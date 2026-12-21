import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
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

const soloLetras = (v) => v.replace(/[^A-Za-zÁÉÍÓÚáéíóúÑñÜü\s]/g, '')
const soloRazonSocial = (v) => v.replace(/[^A-Za-zÁÉÍÓÚáéíóúÑñÜü0-9\s.,&\-/()]/g, '')
const soloCorreo = (v) => v.replace(/[^A-Za-z0-9@._+-]/g, '')
const soloNumeros = (v, max = 12) => v.replace(/\D/g, '').slice(0, max)
const soloAlfanum = (v) => v.replace(/[^A-Za-zÁÉÍÓÚáéíóúÑñÜü0-9\s.,#\-/°()?!:;]/g, '')

export function Component() {
  const nav = useNavigate()
  const [params] = useSearchParams()
  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    setMounted(true)
  }, [])
  const packId = mounted ? params.get('pack') || '' : ''
  const esPack = Boolean(packId)
  const { items, faltantes, quitarFaltante, vaciar } = useCarrito()
  const { precio, productos, packs, packsActivos, cargandoPacks, clinica, waLink, sedes, sedeSlug, sedeActiva, multiSede, cambiarSede } = useContenido()

  const packActivo = useMemo(() => (packId ? packs.find((p) => p.id === packId) || null : null), [packId, packs])
  const lista = useMemo(() => (esPack ? [] : productos.filter((p) => items[p.id])), [esPack, productos, items])
  const subtotal = useMemo(
    () => (esPack ? Number(packActivo?.price || 0) : lista.reduce((s, p) => s + Number(p.precio) * items[p.id], 0)),
    [esPack, packActivo, lista, items],
  )

  const [cfg, setCfg] = useState(null)
  const [loadingCfg, setLoadingCfg] = useState(true)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [reserva, setReserva] = useState(null) // { order, gateway, mode, publicKey, culqiOrderId, formToken, gatewayReady }
  const [tarjeta, setTarjeta] = useState({ numero: '', mes: '', anio: '', cvv: '' })
  const [segundosRestantes, setSegundosRestantes] = useState(null)
  const [pagoPaso, setPagoPaso] = useState(null) // null | 'procesando' | 'confirmado' | 'completado'
  const [docLookup, setDocLookup] = useState({ status: 'idle', msg: '', key: '' })
  const izipayRef = useRef(null)
  const expiradoRef = useRef(false)
  const pagandoRef = useRef(false)

  const [form, setForm] = useState({
    requested_doc_type: '00',
    customer_name: '',
    customer_email: '',
    customer_phone: '',
    customer_doc_number: '',
    customer_address: '',
    pet_owner_dni: '',
    pet_name: '',
    pet_species_id: '1',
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
    setLoadingCfg(true)
    const qs = sedeSlug ? `?sede=${encodeURIComponent(sedeSlug)}` : ''
    fetch(`/api/tienda/config${qs}`, { headers: { accept: 'application/json' } })
      .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
      .then(({ ok, d }) => {
        if (!ok) throw new Error(d?.error || 'No pudimos cargar opciones de entrega.')
        setCfg(d)
        const defDeliv = d.pickup_enabled ? 'pickup' : 'delivery'
        const defZone = d.delivery_zones?.[0]?.id || ''
        const defDoc = d.electronic_billing
          ? d.boleta_enabled
            ? '03'
            : d.factura_enabled
              ? '01'
              : '00'
          : '00'
        setForm((prev) => ({
          ...prev,
          delivery_type: defDeliv,
          delivery_zone_id: defZone,
          requested_doc_type: defDoc,
        }))
      })
      .catch((e) => setErr(e.message))
      .finally(() => setLoadingCfg(false))
  }, [sedeSlug])

  const facturacionWeb = Boolean(cfg?.electronic_billing && (cfg?.boleta_enabled || cfg?.factura_enabled))
  const tipoComp = facturacionWeb ? form.requested_doc_type : '00'
  const esFactura = facturacionWeb && tipoComp === '01'
  const esBoleta = facturacionWeb && tipoComp === '03'

  async function consultarDocumento(docType, docNum, target = 'main') {
    const clean = soloNumeros(docNum, docType === '6' ? 11 : 8)
    const needed = docType === '6' ? 11 : 8
    if (clean.length !== needed) return
    const key = `${target}:${docType}:${clean}`
    setDocLookup({ status: 'loading', msg: docType === '6' ? 'Consultando RUC en SUNAT...' : 'Consultando DNI en RENIEC...', key })
    try {
      const r = await fetch('/api/tienda/documento', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ type: docType, number: clean, sedeSlug: sedeSlug || undefined }),
      })
      const d = await r.json()
      if (!r.ok || !d?.doc) throw new Error(d?.error || 'No encontramos ese documento.')
      const info = d.doc
      if (target === 'main') {
        setForm((prev) => ({
          ...prev,
          customer_name: info.full_name
            ? docType === '6'
              ? soloRazonSocial(info.full_name)
              : soloLetras(info.full_name)
            : prev.customer_name,
          customer_address:
            docType === '6' && info.address
              ? soloAlfanum(info.address)
              : prev.customer_address,
        }))
      } else if (target === 'tutor') {
        setForm((prev) => ({
          ...prev,
          customer_name: prev.customer_name || (info.full_name ? soloRazonSocial(info.full_name) : prev.customer_name),
        }))
      }
      setDocLookup({
        status: info.full_name ? 'ok' : 'warn',
        msg: info.full_name
          ? docType === '6'
            ? 'Razón social y dirección cargadas desde SUNAT.'
            : 'Nombre completado desde RENIEC.'
          : 'No hallado en padrón público. Escríbelo manualmente.',
        key,
      })
    } catch {
      setDocLookup({
        status: 'warn',
        msg: 'No se pudo autocompletar ahora. Puedes ingresarlo manualmente.',
        key,
      })
    }
  }

  useEffect(() => {
    if (!facturacionWeb || reserva) return
    const type = esFactura ? '6' : '1'
    const len = esFactura ? 11 : 8
    const clean = soloNumeros(form.customer_doc_number, len)
    if (clean.length !== len) {
      setDocLookup((prev) => (prev.status !== 'idle' ? { status: 'idle', msg: '', key: '' } : prev))
      return
    }
    const key = `main:${type}:${clean}`
    if (docLookup.key === key) return
    const id = setTimeout(() => {
      void consultarDocumento(type, clean, 'main')
    }, 250)
    return () => clearTimeout(id)
  }, [facturacionWeb, esFactura, form.customer_doc_number, reserva, sedeSlug])

  const zonas = cfg?.delivery_zones || []
  const zonaUnica = zonas.length <= 1
  const zonaActiva = zonas.find((z) => z.id === form.delivery_zone_id) || zonas[0]
  const freeMin = cfg?.free_delivery_min != null ? Number(cfg.free_delivery_min) : null
  const deliveryBaseFee = zonaActiva?.fee != null ? Number(zonaActiva.fee) : 5
  const deliveryFee =
    esPack || form.delivery_type !== 'delivery'
      ? 0
      : freeMin != null && subtotal >= freeMin
        ? 0
        : deliveryBaseFee
  const total = Math.round((subtotal + deliveryFee) * 100) / 100

  function irAPedido(ord) {
    try {
      localStorage.setItem(
        'vetcan-ultimo-pedido',
        JSON.stringify({ order_code: ord.order_code, t: ord.track_token, saved_at: Date.now() }),
      )
    } catch {
      /* almacenamiento no disponible */
    }
    if (!esPack) vaciar()
    nav(`/pedido?codigo=${encodeURIComponent(ord.order_code)}&t=${encodeURIComponent(ord.track_token)}`)
  }

  useEffect(() => {
    const orderId = reserva?.order?.id
    if (!orderId) {
      setSegundosRestantes(null)
      expiradoRef.current = false
      return
    }
    const mins = Number(cfg?.reserve_minutes) || 10
    const parsedExp = Date.parse(reserva.order.reserved_until || '')
    const expiresAt = Number.isFinite(parsedExp) && parsedExp > Date.now() ? parsedExp : Date.now() + mins * 60_000

    const actualizar = () => {
      const rest = Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000))
      setSegundosRestantes(rest)
      if (rest === 0 && !expiradoRef.current) {
        expiradoRef.current = true
        fetch('/api/tienda/cancelar-reserva', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ orderId, sedeSlug: sedeSlug || undefined }),
          keepalive: true,
        })
          .catch(() => {})
          .finally(() => {
            window.location.reload()
          })
      }
    }

    actualizar()
    const timer = setInterval(actualizar, 1000)
    return () => clearInterval(timer)
  }, [reserva?.order?.id, reserva?.order?.reserved_until, cfg?.reserve_minutes, sedeSlug])

  function formatoMinutero(secs) {
    const s = Math.max(0, Number(secs) || 0)
    const mm = String(Math.floor(s / 60)).padStart(2, '0')
    const ss = String(s % 60).padStart(2, '0')
    return `${mm}:${ss}`
  }

  useEffect(() => {
    if (!pagoPaso) return
    const bloquearSalida = (ev) => {
      ev.preventDefault()
      ev.returnValue = ''
    }
    window.addEventListener('beforeunload', bloquearSalida)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('beforeunload', bloquearSalida)
      document.body.style.overflow = ''
    }
  }, [pagoPaso])

  const esperar = (ms) => new Promise((r) => setTimeout(r, ms))

  async function finalizarConModal(ord) {
    setPagoPaso('confirmado')
    await esperar(750)
    setPagoPaso('completado')
    await esperar(900)
    setPagoPaso(null)
    irAPedido(ord)
  }

  async function pagarTarjetaCulqi(e) {
    e.preventDefault()
    if (pagandoRef.current) return
    if (!reserva?.order?.id || !reserva?.publicKey) return
    const num = tarjeta.numero.replace(/\D/g, '')
    const cvv = tarjeta.cvv.replace(/\D/g, '')
    const mes = tarjeta.mes.replace(/\D/g, '').padStart(2, '0')
    let anio = tarjeta.anio.replace(/\D/g, '')
    if (anio.length === 2) anio = `20${anio}`

    if (num.length < 13 || num.length > 16) return setErr('Ingresa un número de tarjeta válido (13 a 16 dígitos).')
    if (!/^(0[1-9]|1[0-2])$/.test(mes) || anio.length !== 4) return setErr('Ingresa mes (MM) y año (AAAA) válidos.')
    if (cvv.length < 3 || cvv.length > 4) return setErr('Ingresa el código CVV (3 o 4 dígitos).')

    pagandoRef.current = true
    setBusy(true)
    setErr('')
    setPagoPaso('procesando')
    try {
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
            email: form.customer_email.trim(),
          }),
        })
        const tokJson = await tokRes.json().catch(() => null)
        if (!tokRes.ok || !tokJson?.id) {
          throw new Error(tokJson?.user_message || tokJson?.merchant_message || 'Culqi no aceptó los datos de la tarjeta.')
        }
        tokenId = tokJson.id
      } catch (directErr) {
        // Si el navegador bloquea CORS en local, enviamos los datos al proxy /api/tienda/pagar-culqi solo si hace falta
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
          email: form.customer_email.trim(),
          sedeSlug: sedeSlug || undefined,
        }),
      })
      const d = await r.json()
      if (!r.ok || !d.ok) throw new Error(d?.error || 'El pago fue rechazado por Culqi.')
      await finalizarConModal(d.order)
    } catch (ex) {
      pagandoRef.current = false
      setPagoPaso(null)
      setErr(ex.message)
    } finally {
      setBusy(false)
    }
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
      if (pagandoRef.current) return false
      pagandoRef.current = true
      setBusy(true)
      setErr('')
      setPagoPaso('procesando')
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
        await finalizarConModal(d.order)
      } catch (e) {
        pagandoRef.current = false
        setPagoPaso(null)
        setErr(e.message)
      } finally {
        setBusy(false)
      }
      return false
    })
  }

  async function reservarYPagar(e) {
    e.preventDefault()
    if (!esPack && faltantes.length > 0) {
      return setErr(`En ${sedeActiva?.name || 'esta sede'} no hay stock de ${faltantes.map((f) => f.nombre).join(', ')}. Quítalos o cambia de sede.`)
    }
    if (!esPack && lista.length === 0) return setErr('Tu carrito está vacío.')
    if (esPack && (!packActivo || !packsActivos)) return setErr('Este pack ya no está disponible en esta sede.')

    const nombreLimpio = (esFactura ? soloRazonSocial(form.customer_name) : soloLetras(form.customer_name)).trim()
    if (nombreLimpio.length < 2) {
      return setErr(esFactura ? 'Ingresa la razón social de la empresa.' : 'Ingresa tu nombre completo (solo letras).')
    }
    const telLimpio = soloNumeros(form.customer_phone, 12)
    if (telLimpio.length < 6) return setErr('Ingresa un celular o WhatsApp válido (solo números).')
    const docClean = soloNumeros(form.customer_doc_number, esFactura ? 11 : 8)
    const tutorDniClean = soloNumeros(form.pet_owner_dni, 8)
    if (esFactura) {
      if (docClean.length !== 11 || !/^(10|15|17|20)/.test(docClean)) {
        return setErr('Ingresa un RUC válido de 11 dígitos (inicia en 10, 15, 17 o 20).')
      }
      if (esPack && tutorDniClean.length !== 8) {
        return setErr('Para comprar un pack con Factura, ingresa el DNI de 8 dígitos del dueño de la mascota.')
      }
    } else if (esBoleta) {
      if (docClean.length !== 8) return setErr('Ingresa un DNI válido de 8 dígitos para tu boleta electrónica.')
    } else {
      if (esPack && docClean.length !== 8) {
        return setErr('Ingresa tu DNI de 8 dígitos para vincular el pack con tu mascota.')
      }
      if (!esPack && docClean.length > 0 && docClean.length !== 8) {
        return setErr('El DNI debe tener exactamente 8 dígitos.')
      }
    }
    const petNameClean = soloAlfanum(form.pet_name).trim().slice(0, 50)
    if (esPack && petNameClean.length < 1) {
      return setErr('Ingresa el nombre de tu mascota para este pack.')
    }

    setBusy(true)
    setErr('')
    try {
      const docType = esFactura ? '6' : docClean.length === 8 ? '1' : null
      const reqDocType = facturacionWeb ? tipoComp : '00'
      const endpoint = esPack ? '/api/tienda/reservar-pack' : '/api/tienda/reservar'
      const bodyPayload = esPack
        ? {
            sedeSlug: sedeSlug || undefined,
            plan_id: packActivo.id,
            requested_doc_type: reqDocType,
            customer_name: nombreLimpio,
            customer_email: form.customer_email.trim(),
            customer_phone: telLimpio,
            customer_doc_type: docType,
            customer_doc_number: docClean,
            customer_address: esFactura ? soloAlfanum(form.customer_address).trim() || null : null,
            pet_owner_dni: esFactura ? tutorDniClean : docClean,
            pet_name: petNameClean,
            pet_species_id: Number(form.pet_species_id || 1),
            notes: form.notes.trim(),
          }
        : {
            sedeSlug: sedeSlug || undefined,
            delivery_type: form.delivery_type,
            delivery_zone_id: zonaActiva?.id || null,
            delivery_address: form.delivery_type === 'delivery' ? form.delivery_address : null,
            delivery_reference: form.delivery_type === 'delivery' ? form.delivery_reference : null,
            requested_doc_type: reqDocType,
            customer_name: nombreLimpio,
            customer_email: form.customer_email.trim(),
            customer_phone: telLimpio,
            customer_doc_type: docType,
            customer_doc_number: docClean || null,
            customer_address: esFactura ? soloAlfanum(form.customer_address).trim() || null : null,
            notes: form.notes.trim(),
            items: lista.map((p) => ({ item_id: p.id, quantity: items[p.id] })),
          }

      const r = await fetch(endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(bodyPayload),
      })
      const d = await r.json()
      if (!r.ok) throw new Error(d?.error || 'No pudimos reservar tu pedido.')
      setReserva(d)
      if (d.gatewayReady && d.gateway === 'izipay') {
        await iniciarIzipay(d)
      }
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
      body: JSON.stringify({ orderId: reserva.order.id, sedeSlug: sedeSlug || undefined }),
    }).catch(() => {})
    setReserva(null)
    setBusy(false)
  }

  const pedidoWa = esPack && packActivo
    ? `Hola ${clinica.nombre}, quiero adquirir el pack:\n• ${packActivo.name} (${precio(total)})\n• Mascota: ${form.pet_name || 'Por indicar'}\n• DNI: ${form.customer_doc_number || 'Por indicar'}`
    : `Hola ${clinica.nombre}, quiero confirmar mi compra:\n` +
      lista.map((p) => `• ${items[p.id]} x ${p.nombre} (${precio(p.precio * items[p.id])})`).join('\n') +
      `\nEntrega: ${form.delivery_type === 'delivery' ? `Delivery Jaén (${form.delivery_address})` : 'Recojo en clínica'}` +
      (form.notes.trim() ? `\nDetalle: ${form.notes.trim()}` : '') +
      `\nTotal: ${precio(total)}`

  return (
    <>
      <Seo
        titulo={esPack ? `Comprar pack · ${clinica.nombre}` : `Finalizar compra · ${clinica.nombre}`}
        descripcion={esPack ? 'Adquiere tu pack de salud veterinario online con tu DNI.' : 'Completa tus datos y elige recojo en sede o delivery en Jaén.'}
        ruta="/checkout"
      />
      <CabeceraPagina
        etiqueta={esPack ? 'Pack de salud online' : 'Checkout seguro'}
        titulo={esPack ? `Adquirir ${packActivo?.name || 'pack'}` : 'Finalizar compra'}
        texto={
          esPack
            ? 'Ingresa tus datos, DNI y el nombre de tu mascota para activar o vincular su pack en recepción.'
            : 'Ingresa tus datos para recibir tu código QR de recojo o rastrear tu delivery en Jaén.'
        }
      />
      <section className="seccion crema">
        <div className="contenedor">
          {loadingCfg || (esPack && cargandoPacks) ? (
            <p>Cargando opciones de pago...</p>
          ) : esPack && (!packsActivos || !packActivo) ? (
            <div className="checkout-card">
              <h2>Este pack no está disponible en esta sede</h2>
              <p>Es posible que el plan ya no esté activo en la página web o corresponda a otra sede.</p>
              <Link className="btn btn-primario" to="/planes">
                <span>Ver packs disponibles</span>
                <Icon name="arrow" size={16} />
              </Link>
            </div>
          ) : !esPack && lista.length === 0 && faltantes.length === 0 ? (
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

                {multiSede && (
                  <div className="checkout-sedes">
                    <h2>Sede de compra</h2>
                    <div className="sedes-bar">
                      {sedes.map((s) => (
                        <button
                          key={s.slug}
                          type="button"
                          disabled={Boolean(reserva)}
                          className={`sede-btn ${s.slug === sedeSlug ? 'on' : ''}`}
                          onClick={() => cambiarSede(s.slug)}
                        >
                          <strong>{s.name}</strong>
                          {s.address && <small>{s.address}</small>}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {!esPack && faltantes.length > 0 && (
                  <div className="checkout-error" role="alert">
                    <p style={{ margin: '0 0 8px' }}>
                      En <strong>{sedeActiva?.name || 'esta sede'}</strong> no hay stock disponible de:
                    </p>
                    <ul className="checkout-faltantes">
                      {faltantes.map((f) => (
                        <li key={`cf-${f.id}`}>
                          <span>{f.qty} × {f.nombre}</span>
                          <button type="button" className="btn btn-secundario btn-chico" onClick={() => quitarFaltante(f.id)}>
                            Quitar
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <h2>1. Tus datos</h2>
                {facturacionWeb && (
                  <div className="checkout-comprobante-sel">
                    <span className="checkout-comprobante-lbl">Comprobante electrónico</span>
                    <div className="radio-cards">
                      {cfg?.boleta_enabled && (
                        <label className={`radio-card ${tipoComp === '03' ? 'on' : ''}`}>
                          <input
                            type="radio"
                            name="requested_doc_type"
                            checked={tipoComp === '03'}
                            disabled={Boolean(reserva)}
                            onChange={() => {
                              setDocLookup({ status: 'idle', msg: '', key: '' })
                              setForm((prev) => ({
                                ...prev,
                                requested_doc_type: '03',
                                customer_doc_number: soloNumeros(prev.customer_doc_number, 8),
                                customer_address: '',
                              }))
                            }}
                          />
                          <div>
                            <strong>Boleta electrónica</strong>
                            <small>Con tu DNI (autocompleta desde RENIEC)</small>
                          </div>
                        </label>
                      )}
                      {cfg?.factura_enabled && (
                        <label className={`radio-card ${tipoComp === '01' ? 'on' : ''}`}>
                          <input
                            type="radio"
                            name="requested_doc_type"
                            checked={tipoComp === '01'}
                            disabled={Boolean(reserva)}
                            onChange={() => {
                              setDocLookup({ status: 'idle', msg: '', key: '' })
                              setForm((prev) => ({
                                ...prev,
                                requested_doc_type: '01',
                                pet_owner_dni: prev.pet_owner_dni || (prev.customer_doc_number.length === 8 ? prev.customer_doc_number : ''),
                                customer_doc_number: '',
                                customer_name: '',
                              }))
                            }}
                          />
                          <div>
                            <strong>Factura electrónica</strong>
                            <small>Con RUC (autocompleta razón social y dirección SUNAT)</small>
                          </div>
                        </label>
                      )}
                    </div>
                  </div>
                )}

                <div className="campo-grid">
                  {facturacionWeb ? (
                    <label className="campo">
                      <span>{esFactura ? 'RUC (11 dígitos) *' : 'DNI (8 dígitos) *'}</span>
                      <div className="campo-doc-row">
                        <input
                          inputMode="numeric"
                          required
                          minLength={esFactura ? 11 : 8}
                          maxLength={esFactura ? 11 : 8}
                          value={form.customer_doc_number}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              customer_doc_number: soloNumeros(e.target.value, esFactura ? 11 : 8),
                            })
                          }
                          placeholder={esFactura ? 'Ej. 20131312955' : '8 dígitos de tu DNI'}
                          disabled={Boolean(reserva)}
                        />
                        <button
                          type="button"
                          className="btn btn-secundario btn-chico"
                          disabled={
                            Boolean(reserva) ||
                            docLookup.status === 'loading' ||
                            form.customer_doc_number.length !== (esFactura ? 11 : 8)
                          }
                          onClick={() => void consultarDocumento(esFactura ? '6' : '1', form.customer_doc_number, 'main')}
                        >
                          {docLookup.status === 'loading' ? '...' : 'Buscar'}
                        </button>
                      </div>
                      {docLookup.msg ? (
                        <small className={`doc-lookup-msg ${docLookup.status}`}>{docLookup.msg}</small>
                      ) : (
                        <small>
                          {esFactura
                            ? 'Al ingresar los 11 dígitos consultaremos SUNAT automáticamente.'
                            : 'Al ingresar los 8 dígitos completaremos tus nombres desde RENIEC.'}
                        </small>
                      )}
                    </label>
                  ) : null}

                  <label className="campo">
                    <span>{esFactura ? 'Razón social *' : 'Nombres completos *'}</span>
                    <input
                      required
                      minLength={2}
                      value={form.customer_name}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          customer_name: esFactura ? soloRazonSocial(e.target.value) : soloLetras(e.target.value),
                        })
                      }
                      placeholder={esFactura ? 'Ej. VETERINARIA PACIFICO S.A.C.' : 'Ej. María Pérez Torres'}
                      disabled={Boolean(reserva)}
                    />
                  </label>

                  {esFactura && (
                    <label className="campo campo-full">
                      <span>Dirección fiscal (SUNAT)</span>
                      <input
                        maxLength={300}
                        value={form.customer_address}
                        onChange={(e) => setForm({ ...form, customer_address: soloAlfanum(e.target.value) })}
                        placeholder="Se completa con tu RUC o ingrésala manualmente"
                        disabled={Boolean(reserva)}
                      />
                    </label>
                  )}

                  <label className="campo">
                    <span>Correo electrónico *</span>
                    <input
                      type="email"
                      required
                      value={form.customer_email}
                      onChange={(e) => setForm({ ...form, customer_email: soloCorreo(e.target.value) })}
                      placeholder="correo@ejemplo.com"
                      disabled={Boolean(reserva)}
                    />
                    <small>Aquí enviaremos tu comprobante y código QR del {esPack ? 'pack' : 'pedido'}.</small>
                  </label>
                  <label className="campo">
                    <span>Celular / WhatsApp *</span>
                    <input
                      inputMode="numeric"
                      required
                      minLength={6}
                      maxLength={12}
                      value={form.customer_phone}
                      onChange={(e) => setForm({ ...form, customer_phone: soloNumeros(e.target.value, 12) })}
                      placeholder="942000000"
                      disabled={Boolean(reserva)}
                    />
                  </label>

                  {!facturacionWeb && (
                    <label className="campo">
                      <span>{esPack ? 'DNI *' : 'DNI (opcional)'}</span>
                      <input
                        inputMode="numeric"
                        required={esPack}
                        minLength={esPack ? 8 : undefined}
                        maxLength={8}
                        value={form.customer_doc_number}
                        onChange={(e) => setForm({ ...form, customer_doc_number: soloNumeros(e.target.value, 8) })}
                        placeholder="8 dígitos de tu DNI"
                        disabled={Boolean(reserva)}
                      />
                      {esPack && <small>Con tu DNI vincularemos este pack con tu mascota en clínica.</small>}
                    </label>
                  )}

                  {esPack && esFactura && (
                    <label className="campo">
                      <span>DNI del dueño de la mascota *</span>
                      <input
                        inputMode="numeric"
                        required
                        minLength={8}
                        maxLength={8}
                        value={form.pet_owner_dni}
                        onChange={(e) => setForm({ ...form, pet_owner_dni: soloNumeros(e.target.value, 8) })}
                        placeholder="8 dígitos de tu DNI"
                        disabled={Boolean(reserva)}
                      />
                      <small>Lo usamos para vincular este pack a la ficha de tu mascota.</small>
                    </label>
                  )}
                </div>

                {esPack ? (
                  <>
                    <h2>2. Datos de tu mascota</h2>
                    <div className="campo-grid">
                      <label className="campo">
                        <span>Nombre de tu mascota *</span>
                        <input
                          required
                          minLength={1}
                          maxLength={50}
                          value={form.pet_name}
                          onChange={(e) => setForm({ ...form, pet_name: soloAlfanum(e.target.value).slice(0, 50) })}
                          placeholder="Ej. Lolita"
                          disabled={Boolean(reserva)}
                        />
                      </label>
                      <label className="campo">
                        <span>Especie *</span>
                        <select
                          value={form.pet_species_id}
                          disabled={Boolean(reserva)}
                          onChange={(e) => setForm({ ...form, pet_species_id: e.target.value })}
                        >
                          <option value="1">Canino (Perro)</option>
                          <option value="2">Felino (Gato)</option>
                          <option value="3">Ave</option>
                          <option value="4">Conejo</option>
                          <option value="5">Hámster</option>
                          <option value="6">Roedor</option>
                        </select>
                      </label>
                    </div>
                  </>
                ) : (
                  <>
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
                            <strong>
                              Delivery solo en {cfg?.delivery_city || 'Jaén'}
                              {zonaUnica ? ` · ${precio(deliveryBaseFee)}` : ''}
                            </strong>
                            <small>
                              {freeMin != null && subtotal >= freeMin
                                ? `Envío gratis por compras desde ${precio(freeMin)}`
                                : zonaUnica
                                  ? `Precio fijo para todo ${cfg?.delivery_city || 'Jaén'} (solo ${cfg?.delivery_city || 'Jaén'})`
                                  : `Desde ${precio(zonas[0]?.fee ?? 5)} · Cobertura urbana en ${cfg?.delivery_city || 'Jaén'}`}
                            </small>
                          </div>
                        </label>
                      )}
                    </div>

                    {form.delivery_type === 'delivery' && (
                      <div className="campo-grid">
                        {zonas.length > 1 && (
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
                        <label className={`campo ${zonaUnica ? 'campo-full' : ''}`}>
                          <span>Dirección exacta en {cfg?.delivery_city || 'Jaén'} *</span>
                          <input
                            required
                            minLength={5}
                            value={form.delivery_address}
                            onChange={(e) => setForm({ ...form, delivery_address: soloAlfanum(e.target.value) })}
                            placeholder="Ej. Calle Bolívar 420, Jaén"
                            disabled={Boolean(reserva)}
                          />
                        </label>
                        <label className="campo campo-full">
                          <span>Referencia para el repartidor (opcional)</span>
                          <input
                            value={form.delivery_reference}
                            onChange={(e) => setForm({ ...form, delivery_reference: soloAlfanum(e.target.value) })}
                            placeholder="Ej. Casa verde frente al parque"
                            disabled={Boolean(reserva)}
                          />
                        </label>
                      </div>
                    )}
                  </>
                )}

                <div className="campo-grid">
                  <label className="campo campo-full">
                    <span>Detalle o indicaciones del cliente (opcional)</span>
                    <textarea
                      rows={2}
                      maxLength={300}
                      value={form.notes}
                      onChange={(e) => setForm({ ...form, notes: soloAlfanum(e.target.value) })}
                      placeholder={esPack ? 'Ej. Ya tengo historia clínica en la veterinaria' : 'Ej. Llámeme antes de ir a entregar el pedido o escríbame al WhatsApp'}
                      disabled={Boolean(reserva)}
                    />
                  </label>
                </div>

                {!reserva ? (
                  <div className="checkout-acciones">
                    {cfg?.gateway_provider !== 'none' ? (
                      <button type="submit" className="btn btn-primario btn-ancho" disabled={busy || (!esPack && (faltantes.length > 0 || lista.length === 0))}>
                        <span>{busy ? (esPack ? 'Preparando pago...' : 'Reservando stock...') : `Continuar al pago · ${precio(total)}`}</span>
                        <Icon name="arrow" size={18} />
                      </button>
                    ) : (
                      <a className="btn btn-primario btn-ancho" href={waLink(pedidoWa)} target="_blank" rel="noopener noreferrer">
                        <span>Confirmar por WhatsApp · {precio(total)}</span>
                        <Icon name="whatsapp" size={18} />
                      </a>
                    )}
                  </div>
                ) : (
                  <div className="checkout-pago-box">
                    <h3>Completa tu pago · {reserva.order.order_code}</h3>

                    {reserva.gatewayReady && reserva.gateway === 'izipay' && (
                      <div ref={izipayRef} className="izipay-wrap">
                        <div className="kr-embedded" />
                      </div>
                    )}

                    {reserva.gatewayReady && reserva.gateway === 'culqi' && (
                      <div className="culqi-card-box">
                        <div className="campo-grid">
                          <label className="campo campo-full">
                            <span>Número de tarjeta (Culqi {reserva.mode === 'test' ? 'Pruebas' : ''})</span>
                            <input
                              inputMode="numeric"
                              autoComplete="cc-number"
                              value={tarjeta.numero}
                              onChange={(e) => setTarjeta({ ...tarjeta, numero: e.target.value })}
                              placeholder={reserva.mode === 'test' ? 'Prueba Visa Culqi: 4111 1111 1111 1111' : '0000 0000 0000 0000'}
                            />
                          </label>
                          <label className="campo">
                            <span>Mes vencimiento (MM)</span>
                            <input
                              inputMode="numeric"
                              maxLength={2}
                              value={tarjeta.mes}
                              onChange={(e) => setTarjeta({ ...tarjeta, mes: e.target.value })}
                              placeholder="12"
                            />
                          </label>
                          <label className="campo">
                            <span>Año vencimiento (AAAA)</span>
                            <input
                              inputMode="numeric"
                              maxLength={4}
                              value={tarjeta.anio}
                              onChange={(e) => setTarjeta({ ...tarjeta, anio: e.target.value })}
                              placeholder="2030"
                            />
                          </label>
                          <label className="campo">
                            <span>CVV</span>
                            <input
                              inputMode="numeric"
                              maxLength={4}
                              value={tarjeta.cvv}
                              onChange={(e) => setTarjeta({ ...tarjeta, cvv: e.target.value })}
                              placeholder="123"
                            />
                          </label>
                        </div>
                        <button type="button" className="btn btn-primario btn-ancho" disabled={busy || Boolean(pagoPaso)} onClick={(e) => void pagarTarjetaCulqi(e)}>
                          <span>{busy || pagoPaso ? 'Procesando...' : 'Pagar'}</span>
                        </button>
                      </div>
                    )}

                    {!reserva.gatewayReady && (
                      <p className="checkout-error" role="alert">
                        Faltan configurar las credenciales de {reserva.gateway === 'izipay' ? 'Izipay' : 'Culqi'} en KoraVet → Configuración → Tienda web y pagos.
                      </p>
                    )}

                    <button type="button" className="link-simple" disabled={busy} onClick={() => void cancelarReservaActual()}>
                      Cambiar datos / cancelar reserva
                    </button>
                  </div>
                )}
              </form>

              <aside className="resumen-box">
                {reserva && segundosRestantes !== null && (
                  <div className={`resumen-timer ${segundosRestantes <= 120 ? 'urgente' : ''}`} role="timer" aria-live="polite">
                    <div>
                      <strong>{esPack ? 'Pack reservado' : 'Stock reservado'} · {reserva.order.order_code}</strong>
                      <small>Completa tu pago antes de que expire el tiempo.</small>
                    </div>
                    <span className="resumen-timer-reloj">{formatoMinutero(segundosRestantes)}</span>
                  </div>
                )}
                <h2>Resumen</h2>
                {esPack && packActivo ? (
                  <>
                    <ul>
                      <li>
                        <span>1 × {packActivo.name}</span>
                        <strong>{precio(packActivo.price)}</strong>
                      </li>
                    </ul>
                    {Number(packActivo.discount_percent || 0) > 0 && Number(packActivo.regular_price) > Number(packActivo.price) && (
                      <div className="resumen-linea">
                        <span>Descuento web (-{packActivo.discount_percent}%)</span>
                        <span>-{precio(Number(packActivo.regular_price) - Number(packActivo.price))}</span>
                      </div>
                    )}
                    <div className="resumen-linea">
                      <span>Vigencia</span>
                      <span>{packActivo.term_months} {packActivo.term_months === 1 ? 'mes' : 'meses'}</span>
                    </div>
                    {sedeActiva && (
                      <div className="resumen-linea">
                        <span>Sede</span>
                        <span>{sedeActiva.name}</span>
                      </div>
                    )}
                  </>
                ) : (
                  <>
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
                      <span>
                        {form.delivery_type === 'delivery'
                          ? zonaUnica
                            ? `Delivery (Todo ${cfg?.delivery_city || 'Jaén'})`
                            : `Delivery (${zonaActiva?.name || 'Jaén'})`
                          : 'Recojo en clínica'}
                      </span>
                      <span>{deliveryFee === 0 ? 'Gratis' : precio(deliveryFee)}</span>
                    </div>
                  </>
                )}
                <div className="resumen-total">
                  <span>Total a pagar</span>
                  <strong>{precio(total)}</strong>
                </div>
              </aside>
            </div>
          )}
        </div>
      </section>

      {pagoPaso && (
        <div className="pago-modal-velo" role="dialog" aria-modal="true" aria-labelledby="pago-modal-titulo">
          <div className="pago-modal">
            <div className={`pago-modal-icono ${pagoPaso === 'completado' ? 'ok' : ''}`} aria-hidden="true">
              {pagoPaso === 'completado' ? <Icon name="check" size={30} /> : <span className="pago-spinner" />}
            </div>
            <h2 id="pago-modal-titulo">
              {pagoPaso === 'procesando'
                ? 'Procesando el pago...'
                : pagoPaso === 'confirmado'
                  ? 'Pago confirmado'
                  : 'Pago realizado correctamente'}
            </h2>
            <ol className="pago-pasos">
              {[
                { key: 'procesando', label: 'Procesando el pago' },
                { key: 'confirmado', label: 'Pago confirmado' },
                { key: 'completado', label: 'Pago realizado correctamente' },
              ].map((paso, idx) => {
                const pasoIdx = pagoPaso === 'procesando' ? 0 : pagoPaso === 'confirmado' ? 1 : 2
                const estado = idx < pasoIdx || pagoPaso === 'completado' ? 'ok' : idx === pasoIdx ? 'on' : ''
                return (
                  <li key={paso.key} className={estado}>
                    <span className="pago-paso-dot">
                      {estado === 'ok' ? <Icon name="check" size={14} /> : idx + 1}
                    </span>
                    <span>{paso.label}</span>
                  </li>
                )
              })}
            </ol>
            <p className="pago-modal-aviso">
              No recargues ni actualices la página. Estamos procesando tu pago de forma segura.
            </p>
          </div>
        </div>
      )}
    </>
  )
}
