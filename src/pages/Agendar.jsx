import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { TIENDA_DEL_SISTEMA } from '../ajustes'
import Icon from '../components/Icon'
import PagoModal from '../components/PagoModal'
import Seo, { schemaMigas } from '../components/Seo'
import { CabeceraPagina, Reveal } from '../components/ui'
import { useContenido } from '../contenido'
import {
  cobrarCulqiConReserva,
  consultarDocApi,
  formatoMinutero,
  montarFormularioIzipay,
  soloAlfanum,
  soloCorreo,
  soloLetras,
  soloNumeros,
  soloRazonSocial,
} from '../lib/checkoutUtils'

const ESPECIES_OPTS = [
  { id: '1', label: 'Canino (Perro)', group: 'dog' },
  { id: '2', label: 'Felino (Gato)', group: 'cat' },
  { id: '3', label: 'Ave / Otro', group: 'other' },
  { id: '4', label: 'Conejo', group: 'other' },
  { id: '5', label: 'Hámster', group: 'other' },
]

const TAMANOS = ['mini', 'pequeño', 'mediano', 'grande', 'gigante']
const PELOS = ['corto', 'largo']

const dos = (n) => String(n).padStart(2, '0')
const fechaLocal = (d) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`
const sumarDias = (iso, dias) => {
  if (!iso) return undefined
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(y, m - 1, d + dias)
  return fechaLocal(dt)
}
const formatoFechaCorta = (iso) => {
  if (!iso) return ''
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('es-PE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
}

function resolvePricing(srv, speciesId, size, coat) {
  if (!srv) return { servicePrice: 0, payNow: 0, balanceDue: 0, duration: 30, payMode: 'none' }
  const spGroup = ESPECIES_OPTS.find((x) => x.id === String(speciesId))?.group || 'dog'
  const by = Array.isArray(srv.price_by) ? srv.price_by : []
  const wantSp = by.includes('species') ? spGroup : null
  const wantSize = by.includes('size') ? size : null
  const wantCoat = by.includes('coat') ? coat : null
  const exact = (srv.prices || []).find(
    (p) =>
      (p.species_group || null) === wantSp &&
      (p.size || null) === wantSize &&
      (p.coat || null) === wantCoat,
  )
  let servicePrice = Number(exact ? exact.price : srv.price) || 0
  const duration = Number(exact?.duration || srv.duration || 30)
  const payMode = srv.web_payment_mode || 'none'
  const depositCfg = Number(srv.web_deposit_amount || 0)

  let payNow = 0
  if (payMode === 'deposit' && depositCfg > 0) {
    payNow = servicePrice > 0 ? Math.min(servicePrice, depositCfg) : depositCfg
    if (servicePrice <= 0) servicePrice = payNow
  } else if (payMode === 'full' && servicePrice > 0) {
    payNow = servicePrice
  }
  const round2 = (n) => Math.round(n * 100) / 100
  return {
    servicePrice: round2(servicePrice),
    payNow: round2(payNow),
    balanceDue: round2(Math.max(0, servicePrice - payNow)),
    duration,
    payMode,
  }
}

export function Component() {
  const nav = useNavigate()
  const [params] = useSearchParams()
  const c = useContenido()
  const { clinica, precio, waLink, tel, sedes, sedeSlug, multiSede, cambiarSede } = c
  const t = c.paginas.agendar

  const [cfg, setCfg] = useState(null)
  const [catalog, setCatalog] = useState(null)
  const [cargando, setCargando] = useState(TIENDA_DEL_SISTEMA)
  const [slots, setSlots] = useState([])
  const [cargandoSlots, setCargandoSlots] = useState(false)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [reserva, setReserva] = useState(null)
  const [tarjeta, setTarjeta] = useState({ numero: '', mes: '', anio: '', cvv: '' })
  const [segundosRestantes, setSegundosRestantes] = useState(null)
  const [pagoPaso, setPagoPaso] = useState(null)
  const [docLookup, setDocLookup] = useState({ status: 'idle', msg: '', key: '' })
  const [termsAccepted, setTermsAccepted] = useState(false)
  const izipayRef = useRef(null)
  const expiradoRef = useRef(false)
  const pagandoRef = useRef(false)

  const [form, setForm] = useState({
    type_id: '',
    fecha: '',
    start_at: '',
    slot_label: '',
    pet_species_id: '1',
    booking_size: 'mediano',
    booking_coat: 'corto',
    pet_name: '',
    requested_doc_type: '00',
    customer_name: '',
    customer_email: '',
    customer_phone: '',
    customer_doc_number: '',
    customer_address: '',
    notes: '',
  })

  useEffect(() => {
    if (!TIENDA_DEL_SISTEMA) {
      setCargando(false)
      return
    }
    let alive = true
    setCargando(true)
    const qs = sedeSlug ? `?sede=${encodeURIComponent(sedeSlug)}` : ''
    Promise.all([
      fetch(`/api/tienda/config${qs}`, { headers: { accept: 'application/json' } }).then((r) => r.json().catch(() => null)),
      fetch(`/api/tienda/citas-config${qs}`, { headers: { accept: 'application/json' } }).then((r) => r.json().catch(() => null)),
    ])
      .then(([cfgData, catData]) => {
        if (!alive) return
        setCfg(cfgData)
        setCatalog(catData)
        const types = Array.isArray(catData?.types) ? catData.types : []
        const pre = (params.get('servicio') || '').trim().toLowerCase()
        const match =
          (pre && types.find((x) => x.name.toLowerCase() === pre || x.name.toLowerCase().includes(pre))) ||
          types[0]
        const todayStr = catData?.today || fechaLocal(new Date())
        setForm((prev) => ({
          ...prev,
          type_id: match?.id || '',
          fecha: prev.fecha && prev.fecha >= todayStr ? prev.fecha : todayStr,
          start_at: '',
          slot_label: '',
          requested_doc_type: cfgData?.boleta_enabled ? '03' : cfgData?.factura_enabled ? '01' : '00',
        }))
      })
      .finally(() => {
        if (alive) setCargando(false)
      })
    return () => {
      alive = false
    }
  }, [sedeSlug, params])

  const types = useMemo(() => (Array.isArray(catalog?.types) ? catalog.types : []), [catalog])
  const onlineActivo = Boolean(TIENDA_DEL_SISTEMA && catalog?.enabled !== false && types.length > 0)
  const srvActivo = useMemo(() => types.find((x) => x.id === form.type_id) || types[0] || null, [types, form.type_id])

  const cargarHorarios = useCallback(async (typeId, dateStr, slug) => {
    if (!typeId || !dateStr) {
      setSlots([])
      return
    }
    setCargandoSlots(true)
    try {
      const qs = new URLSearchParams({ typeId, date: dateStr })
      if (slug) qs.set('sede', slug)
      const r = await fetch(`/api/tienda/citas-horarios?${qs.toString()}`, { headers: { accept: 'application/json' } })
      const d = await r.json().catch(() => null)
      const list = Array.isArray(d?.slots) ? d.slots : []
      setSlots(list)
      setForm((prev) =>
        list.some((s) => s.start_at === prev.start_at)
          ? prev
          : { ...prev, start_at: '', slot_label: '' },
      )
    } catch {
      setSlots([])
    } finally {
      setCargandoSlots(false)
    }
  }, [])

  useEffect(() => {
    if (!onlineActivo || !srvActivo?.id || !form.fecha || reserva) return
    void cargarHorarios(srvActivo.id, form.fecha, sedeSlug)
  }, [onlineActivo, srvActivo?.id, form.fecha, sedeSlug, reserva, cargarHorarios])

  const facturacionWeb = Boolean(cfg?.electronic_billing_enabled && (cfg?.boleta_enabled || cfg?.factura_enabled))
  const tipoComp = facturacionWeb ? form.requested_doc_type : '00'
  const esFactura = facturacionWeb && tipoComp === '01'
  const esBoleta = facturacionWeb && tipoComp === '03'

  const pricing = useMemo(
    () => resolvePricing(srvActivo, form.pet_species_id, form.booking_size, form.booking_coat),
    [srvActivo, form.pet_species_id, form.booking_size, form.booking_coat],
  )

  const especiesPermitidas = useMemo(() => {
    const groups = Array.isArray(srvActivo?.species_groups) ? srvActivo.species_groups : ['dog', 'cat']
    const filtered = ESPECIES_OPTS.filter((e) => groups.includes(e.group))
    return filtered.length ? filtered : ESPECIES_OPTS
  }, [srvActivo])

  useEffect(() => {
    if (especiesPermitidas.some((e) => e.id === form.pet_species_id)) return
    setForm((prev) => ({ ...prev, pet_species_id: especiesPermitidas[0]?.id || '1' }))
  }, [especiesPermitidas, form.pet_species_id])

  const consultarDocumento = useCallback(async (docType, docNum) => {
    const clean = soloNumeros(docNum, docType === '6' ? 11 : 8)
    const needed = docType === '6' ? 11 : 8
    if (clean.length !== needed) return
    const key = `${docType}:${clean}`
    setDocLookup({ status: 'loading', msg: docType === '6' ? 'Consultando RUC en SUNAT...' : 'Consultando DNI en RENIEC...', key })
    try {
      const info = await consultarDocApi({ docType, docNum: clean, sedeSlug })
      setForm((prev) => ({
        ...prev,
        customer_name: info.full_name
          ? docType === '6'
            ? soloRazonSocial(info.full_name)
            : soloLetras(info.full_name)
          : prev.customer_name,
        customer_address: docType === '6' && info.address ? soloAlfanum(info.address) : prev.customer_address,
      }))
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
      setDocLookup({ status: 'warn', msg: 'No se pudo autocompletar ahora. Puedes ingresarlo manualmente.', key })
    }
  }, [sedeSlug])

  useEffect(() => {
    if (!facturacionWeb || reserva) return
    const type = esFactura ? '6' : '1'
    const len = esFactura ? 11 : 8
    const clean = soloNumeros(form.customer_doc_number, len)
    if (clean.length !== len) {
      setDocLookup((prev) => (prev.status !== 'idle' ? { status: 'idle', msg: '', key: '' } : prev))
      return
    }
    const key = `${type}:${clean}`
    if (docLookup.key === key) return
    const id = setTimeout(() => {
      void consultarDocumento(type, clean)
    }, 250)
    return () => clearTimeout(id)
  }, [facturacionWeb, esFactura, form.customer_doc_number, reserva, consultarDocumento, docLookup.key])

  const irAPedido = useCallback(
    (ord) => {
      try {
        localStorage.setItem(
          'vetcan-ultimo-pedido',
          JSON.stringify({ order_code: ord.order_code, t: ord.track_token, saved_at: Date.now() }),
        )
      } catch {
        /* almacenamiento no disponible */
      }
      nav(`/pedido?codigo=${encodeURIComponent(ord.order_code)}&t=${encodeURIComponent(ord.track_token)}`)
    },
    [nav],
  )

  useEffect(() => {
    const orderId = reserva?.order?.id
    if (!orderId) {
      setSegundosRestantes(null)
      expiradoRef.current = false
      return
    }
    const mins = Number(catalog?.reserve_minutes || cfg?.reserve_minutes || 10)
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
  }, [reserva?.order?.id, reserva?.order?.reserved_until, catalog?.reserve_minutes, cfg?.reserve_minutes, sedeSlug])

  useEffect(() => {
    if (!pagoPaso) return
    const bloquear = (ev) => {
      ev.preventDefault()
      ev.returnValue = ''
    }
    window.addEventListener('beforeunload', bloquear)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('beforeunload', bloquear)
      document.body.style.overflow = ''
    }
  }, [pagoPaso])

  const finalizarConModal = useCallback(
    async (ord) => {
      setPagoPaso('confirmado')
      await new Promise((r) => setTimeout(r, 700))
      setPagoPaso('completado')
      await new Promise((r) => setTimeout(r, 850))
      setPagoPaso(null)
      irAPedido(ord)
    },
    [irAPedido],
  )

  async function pagarTarjetaCulqi(e) {
    e.preventDefault()
    if (pagandoRef.current || !reserva?.order?.id || !reserva?.publicKey) return
    pagandoRef.current = true
    setBusy(true)
    setErr('')
    setPagoPaso('procesando')
    try {
      const ord = await cobrarCulqiConReserva({ reserva, tarjeta, email: form.customer_email, sedeSlug })
      await finalizarConModal(ord)
    } catch (ex) {
      pagandoRef.current = false
      setPagoPaso(null)
      setErr(ex.message)
    } finally {
      setBusy(false)
    }
  }

  async function separarCita(e) {
    e.preventDefault()
    if (!srvActivo?.id) return setErr('Elige el servicio que deseas agendar.')
    if (!form.fecha || !form.start_at) return setErr('Elige una fecha y un horario disponible.')
    if (srvActivo.require_terms && !termsAccepted) return setErr('Debes aceptar los requisitos del servicio antes de continuar.')

    const nombreLimpio = (esFactura ? soloRazonSocial(form.customer_name) : soloLetras(form.customer_name)).trim()
    if (nombreLimpio.length < 2) return setErr(esFactura ? 'Ingresa la razón social de la empresa.' : 'Ingresa tu nombre completo.')
    const telLimpio = soloNumeros(form.customer_phone, 12)
    if (telLimpio.length < 6) return setErr('Ingresa un celular o WhatsApp válido (solo números).')
    const petClean = soloAlfanum(form.pet_name).trim().slice(0, 60)
    if (petClean.length < 1) return setErr('Ingresa el nombre de tu mascota.')

    const docClean = soloNumeros(form.customer_doc_number, esFactura ? 11 : 8)
    if (esFactura && (docClean.length !== 11 || !/^(10|15|17|20)/.test(docClean))) {
      return setErr('Ingresa un RUC válido de 11 dígitos.')
    }
    if (esBoleta && docClean.length !== 8) {
      return setErr('Ingresa un DNI válido de 8 dígitos para tu boleta electrónica.')
    }
    if (!esFactura && !esBoleta && docClean.length > 0 && docClean.length !== 8) {
      return setErr('El DNI debe tener 8 dígitos.')
    }

    setBusy(true)
    setErr('')
    try {
      const r = await fetch('/api/tienda/reservar-cita', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          sedeSlug: sedeSlug || undefined,
          type_id: srvActivo.id,
          start_at: form.start_at,
          booking_size: (srvActivo.price_by || []).includes('size') ? form.booking_size : null,
          booking_coat: (srvActivo.price_by || []).includes('coat') ? form.booking_coat : null,
          pet_name: petClean,
          pet_species_id: Number(form.pet_species_id || 1),
          requested_doc_type: pricing.payNow > 0 && facturacionWeb ? tipoComp : '00',
          customer_name: nombreLimpio,
          customer_email: form.customer_email.trim(),
          customer_phone: telLimpio,
          customer_doc_type: esFactura ? '6' : docClean.length === 8 ? '1' : null,
          customer_doc_number: docClean || null,
          customer_address: esFactura ? soloAlfanum(form.customer_address).trim() || null : null,
          notes: form.notes.trim(),
        }),
      })
      const d = await r.json()
      if (!r.ok) {
        await cargarHorarios(srvActivo.id, form.fecha, sedeSlug)
        throw new Error(d?.error || 'No pudimos separar ese horario.')
      }

      if (d.bookingFree && d.order?.payment_status === 'paid') {
        irAPedido(d.order)
        return
      }

      setReserva(d)
      if (d.gatewayReady && d.gateway === 'izipay') {
        await montarFormularioIzipay({
          resData: d,
          sedeSlug,
          pagandoRef,
          onStart: () => {
            setBusy(true)
            setErr('')
            setPagoPaso('procesando')
          },
          onSuccess: finalizarConModal,
          onError: (ex) => {
            setPagoPaso(null)
            setErr(ex.message)
          },
          onFinally: () => setBusy(false),
        })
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
    if (srvActivo?.id && form.fecha) void cargarHorarios(srvActivo.id, form.fecha, sedeSlug)
  }

  if (cargando) {
    return (
      <>
        <Seo titulo={t.seoTitulo} descripcion={t.seoDescripcion} ruta="/agendar" schema={schemaMigas(c, [{ nombre: 'Agendar cita', ruta: '/agendar' }])} />
        <CabeceraPagina etiqueta={t.etiqueta} titulo={t.titulo} texto={t.texto} />
        <section className="seccion crema">
          <div className="contenedor">
            <div className="checkout-card"><p>Cargando servicios y horarios disponibles...</p></div>
          </div>
        </section>
      </>
    )
  }

  if (!onlineActivo) {
    return <FallbackWhatsApp c={c} t={t} />
  }

  const hoyMin = catalog?.today || fechaLocal(new Date())
  const maxFecha = sumarDias(hoyMin, Number(srvActivo?.max_days_ahead || 30))
  const by = Array.isArray(srvActivo?.price_by) ? srvActivo.price_by : []
  const msgWa =
    `Hola ${clinica.nombre}, consulto por una cita de ${srvActivo?.name || 'atención'}` +
    (form.fecha ? ` para el ${fechaTextoSafe(form.fecha)}` : '') +
    (form.slot_label ? ` a las ${form.slot_label}` : '') +
    (form.pet_name ? ` (${form.pet_name})` : '')

  return (
    <>
      <Seo titulo={t.seoTitulo} descripcion={t.seoDescripcion} ruta="/agendar" schema={schemaMigas(c, [{ nombre: 'Agendar cita', ruta: '/agendar' }])} />
      <CabeceraPagina
        etiqueta={t.etiqueta}
        titulo={t.titulo}
        texto="Elige consulta médica o baño, selecciona un horario realmente libre en agenda y sepáralo al instante sin cruces."
      />
      <section className="seccion crema">
        <div className="contenedor">
          <div className="checkout-grid">
            <form className="checkout-card" onSubmit={separarCita}>
              {cfg?.gateway_mode === 'test' && pricing.payNow > 0 && (
                <p className="checkout-badge">Modo Pruebas (Sandbox) · Sin cobros reales</p>
              )}
              {err && <p className="checkout-error" role="alert">{err}</p>}

              {multiSede && (
                <div className="checkout-sedes">
                  <h2>Sede de atención</h2>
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

              <h2>1. Elige el servicio (Consulta o Baño)</h2>
              <div className="cita-servicios">
                {types.map((s) => {
                  const p = resolvePricing(s, form.pet_species_id, form.booking_size, form.booking_coat)
                  const selected = s.id === srvActivo?.id
                  return (
                    <button
                      key={s.id}
                      type="button"
                      disabled={Boolean(reserva)}
                      className={`cita-srv ${selected ? 'on' : ''}`}
                      onClick={() => {
                        setTermsAccepted(false)
                        setForm((prev) => ({ ...prev, type_id: s.id, start_at: '', slot_label: '' }))
                      }}
                    >
                      <div className="cita-srv-top">
                        <strong>{s.name}</strong>
                        <span className="cita-srv-precio">{p.servicePrice > 0 ? precio(p.servicePrice) : 'En clínica'}</span>
                      </div>
                      {s.description && <p className="cita-srv-desc">{s.description}</p>}
                      <span className="cita-srv-pill">
                        {p.payMode === 'deposit' && p.payNow > 0
                          ? `Separas con adelanto ${precio(p.payNow)}`
                          : p.payMode === 'full' && p.payNow > 0
                            ? `Pago online ${precio(p.payNow)}`
                            : 'Reserva gratuita (pagas en clínica)'}{' '}
                        · {p.duration} min
                      </span>
                    </button>
                  )
                })}
              </div>

              {(by.includes('size') || by.includes('coat')) && (
                <div className="campo-grid">
                  {by.includes('size') && (
                    <label className="campo">
                      <span>Tamaño de tu mascota</span>
                      <select
                        disabled={Boolean(reserva)}
                        value={form.booking_size}
                        onChange={(e) => setForm({ ...form, booking_size: e.target.value })}
                      >
                        {TAMANOS.map((sz) => (
                          <option key={sz} value={sz}>{sz.charAt(0).toUpperCase() + sz.slice(1)}</option>
                        ))}
                      </select>
                    </label>
                  )}
                  {by.includes('coat') && (
                    <label className="campo">
                      <span>Tipo de pelo</span>
                      <select
                        disabled={Boolean(reserva)}
                        value={form.booking_coat}
                        onChange={(e) => setForm({ ...form, booking_coat: e.target.value })}
                      >
                        {PELOS.map((ct) => (
                          <option key={ct} value={ct}>Pelo {ct}</option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>
              )}

              <h2>2. Fecha y horario disponible (sin cruces)</h2>
              <div className="campo-grid">
                <label className="campo">
                  <span>Fecha *</span>
                  <input
                    type="date"
                    required
                    min={hoyMin}
                    max={maxFecha}
                    disabled={Boolean(reserva)}
                    value={form.fecha}
                    onChange={(e) => setForm({ ...form, fecha: e.target.value, start_at: '', slot_label: '' })}
                  />
                </label>
                <div className="campo">
                  <span>Horario elegido</span>
                  <input
                    readOnly
                    value={form.slot_label ? `${fechaTextoSafe(form.fecha)} · ${form.slot_label}` : 'Selecciona una hora libre abajo'}
                  />
                </div>
              </div>

              {cargandoSlots ? (
                <p className="cita-vacia">Consultando agenda en vivo de la clínica...</p>
              ) : slots.length === 0 ? (
                <p className="cita-vacia">
                  No hay horarios libres para {srvActivo?.name} el {fechaTextoSafe(form.fecha)}. Prueba otra fecha o contáctanos por WhatsApp.
                </p>
              ) : (
                <div className="cita-horas" role="radiogroup" aria-label="Horarios disponibles">
                  {slots.map((sl) => (
                    <button
                      key={sl.start_at}
                      type="button"
                      disabled={Boolean(reserva)}
                      className={`cita-hora ${form.start_at === sl.start_at ? 'on' : ''}`}
                      onClick={() => setForm({ ...form, start_at: sl.start_at, slot_label: sl.label })}
                    >
                      {sl.label}
                    </button>
                  ))}
                </div>
              )}

              <h2>3. Tus datos y mascota</h2>
              {pricing.payNow > 0 && facturacionWeb && (
                <div className="checkout-comprobante-sel">
                  <span className="checkout-comprobante-lbl">Comprobante electrónico por tu adelanto</span>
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
                          <small>Con tu DNI (RENIEC)</small>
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
                              customer_doc_number: '',
                              customer_name: '',
                            }))
                          }}
                        />
                        <div>
                          <strong>Factura electrónica</strong>
                          <small>Con RUC (SUNAT)</small>
                        </div>
                      </label>
                    )}
                  </div>
                </div>
              )}

              <div className="campo-grid">
                {pricing.payNow > 0 && facturacionWeb ? (
                  <label className="campo">
                    <span>{esFactura ? 'RUC (11 dígitos) *' : 'DNI (8 dígitos) *'}</span>
                    <div className="campo-doc-row">
                      <input
                        inputMode="numeric"
                        required
                        minLength={esFactura ? 11 : 8}
                        maxLength={esFactura ? 11 : 8}
                        value={form.customer_doc_number}
                        onChange={(e) => setForm({ ...form, customer_doc_number: soloNumeros(e.target.value, esFactura ? 11 : 8) })}
                        placeholder={esFactura ? 'Ej. 20131312955' : '8 dígitos de tu DNI'}
                        disabled={Boolean(reserva)}
                      />
                      <button
                        type="button"
                        className="btn btn-secundario btn-chico"
                        disabled={Boolean(reserva) || docLookup.status === 'loading' || form.customer_doc_number.length !== (esFactura ? 11 : 8)}
                        onClick={() => void consultarDocumento(esFactura ? '6' : '1', form.customer_doc_number)}
                      >
                        {docLookup.status === 'loading' ? 'Buscando...' : 'Buscar'}
                      </button>
                    </div>
                    {docLookup.msg && <small className={`campo-ayuda ${docLookup.status}`}>{docLookup.msg}</small>}
                  </label>
                ) : (
                  <label className="campo">
                    <span>DNI (opcional)</span>
                    <input
                      inputMode="numeric"
                      maxLength={8}
                      value={form.customer_doc_number}
                      onChange={(e) => setForm({ ...form, customer_doc_number: soloNumeros(e.target.value, 8) })}
                      placeholder="Ej. 71234567"
                      disabled={Boolean(reserva)}
                    />
                  </label>
                )}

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
                    placeholder={esFactura ? 'Razón social de la empresa' : 'Ej. Sofía Paredes'}
                    disabled={Boolean(reserva)}
                  />
                </label>

                {esFactura && (
                  <label className="campo campo-full">
                    <span>Dirección fiscal *</span>
                    <input
                      required
                      minLength={5}
                      value={form.customer_address}
                      onChange={(e) => setForm({ ...form, customer_address: soloAlfanum(e.target.value) })}
                      placeholder="Dirección registrada en SUNAT"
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
                    placeholder="tucorreo@ejemplo.com"
                    disabled={Boolean(reserva)}
                  />
                </label>

                <label className="campo">
                  <span>Celular / WhatsApp *</span>
                  <input
                    type="tel"
                    inputMode="numeric"
                    required
                    minLength={6}
                    maxLength={12}
                    value={form.customer_phone}
                    onChange={(e) => setForm({ ...form, customer_phone: soloNumeros(e.target.value, 12) })}
                    placeholder="942 000 000"
                    disabled={Boolean(reserva)}
                  />
                </label>

                <label className="campo">
                  <span>Nombre de tu mascota *</span>
                  <input
                    required
                    maxLength={60}
                    value={form.pet_name}
                    onChange={(e) => setForm({ ...form, pet_name: soloAlfanum(e.target.value).slice(0, 60) })}
                    placeholder="Ej. Rocky"
                    disabled={Boolean(reserva)}
                  />
                </label>

                <label className="campo">
                  <span>Especie *</span>
                  <select
                    disabled={Boolean(reserva)}
                    value={form.pet_species_id}
                    onChange={(e) => setForm({ ...form, pet_species_id: e.target.value })}
                  >
                    {especiesPermitidas.map((sp) => (
                      <option key={sp.id} value={sp.id}>{sp.label}</option>
                    ))}
                  </select>
                </label>

                <label className="campo campo-full">
                  <span>Motivo o detalle de la cita (opcional)</span>
                  <textarea
                    rows={2}
                    maxLength={300}
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: soloAlfanum(e.target.value) })}
                    placeholder="Ej. Viene para su baño medicado o control general"
                    disabled={Boolean(reserva)}
                  />
                </label>
              </div>

              {srvActivo?.requirements && (
                <div className="cita-vacia">
                  <strong>Requisitos:</strong> {srvActivo.requirements}
                  {srvActivo.require_terms && (
                    <label style={{ display: 'flex', gap: 8, marginTop: 8, alignItems: 'center', fontWeight: 600 }}>
                      <input
                        type="checkbox"
                        checked={termsAccepted}
                        disabled={Boolean(reserva)}
                        onChange={(e) => setTermsAccepted(e.target.checked)}
                      />
                      <span>Acepto los requisitos del servicio</span>
                    </label>
                  )}
                </div>
              )}

              {!reserva ? (
                <div className="checkout-acciones">
                  {pricing.payNow > 0 && cfg?.gateway_provider === 'none' ? (
                    <a className="btn btn-primario btn-ancho" href={waLink(msgWa)} target="_blank" rel="noopener noreferrer">
                      <span>Coordinar cita por WhatsApp</span>
                      <Icon name="whatsapp" size={18} />
                    </a>
                  ) : (
                    <button type="submit" className="btn btn-primario btn-ancho" disabled={busy || !form.start_at}>
                      <span>
                        {busy
                          ? 'Separando horario...'
                          : pricing.payNow > 0
                            ? `Separar cita y pagar ${precio(pricing.payNow)}`
                            : 'Confirmar cita ahora (sin pago online)'}
                      </span>
                      <Icon name="arrow" size={18} />
                    </button>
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
                          <input inputMode="numeric" maxLength={2} value={tarjeta.mes} onChange={(e) => setTarjeta({ ...tarjeta, mes: e.target.value })} placeholder="12" />
                        </label>
                        <label className="campo">
                          <span>Año vencimiento (AAAA)</span>
                          <input inputMode="numeric" maxLength={4} value={tarjeta.anio} onChange={(e) => setTarjeta({ ...tarjeta, anio: e.target.value })} placeholder="2030" />
                        </label>
                        <label className="campo">
                          <span>CVV</span>
                          <input inputMode="numeric" maxLength={4} value={tarjeta.cvv} onChange={(e) => setTarjeta({ ...tarjeta, cvv: e.target.value })} placeholder="123" />
                        </label>
                      </div>
                      <button type="button" className="btn btn-primario btn-ancho" disabled={busy || Boolean(pagoPaso)} onClick={(e) => void pagarTarjetaCulqi(e)}>
                        <span>{busy || pagoPaso ? 'Procesando...' : `Pagar ${precio(reserva.order.total)}`}</span>
                      </button>
                    </div>
                  )}

                  {!reserva.gatewayReady && (
                    <p className="checkout-error" role="alert">
                      Faltan configurar las credenciales de {reserva.gateway === 'izipay' ? 'Izipay' : 'Culqi'} en KoraVet → Configuración → Tienda web y pagos.
                    </p>
                  )}

                  <button type="button" className="link-simple" disabled={busy} onClick={() => void cancelarReservaActual()}>
                    Cambiar horario / cancelar reserva
                  </button>
                </div>
              )}
            </form>

            <aside className="resumen-box">
              {reserva && segundosRestantes !== null && (
                <div className={`resumen-timer ${segundosRestantes <= 120 ? 'urgente' : ''}`} role="timer" aria-live="polite">
                  <div>
                    <strong>Horario apartado · {reserva.order.order_code}</strong>
                    <small>Completa tu pago antes de que expire el tiempo.</small>
                  </div>
                  <span className="resumen-timer-reloj">{formatoMinutero(segundosRestantes)}</span>
                </div>
              )}

              <h2>Resumen de tu cita</h2>
              <ul>
                <li>
                  <span>{srvActivo?.name || 'Servicio'}</span>
                  <strong>{pricing.servicePrice > 0 ? precio(pricing.servicePrice) : 'En clínica'}</strong>
                </li>
              </ul>
              <div className="resumen-linea">
                <span>Duración aprox.</span>
                <span>{pricing.duration} min</span>
              </div>
              <div className="resumen-linea">
                <span>Fecha y hora</span>
                <span>{form.slot_label ? `${fechaTextoSafe(form.fecha)} · ${form.slot_label}` : 'Por elegir'}</span>
              </div>
              {form.pet_name && (
                <div className="resumen-linea">
                  <span>Mascota</span>
                  <span>{form.pet_name}</span>
                </div>
              )}
              {pricing.payMode === 'deposit' && pricing.balanceDue > 0 && (
                <div className="resumen-linea">
                  <span>Saldo a pagar en clínica</span>
                  <span>{precio(pricing.balanceDue)}</span>
                </div>
              )}
              <div className="resumen-total">
                <span>{pricing.payMode === 'deposit' && pricing.balanceDue > 0 ? 'Adelanto a pagar hoy' : 'Total a pagar hoy'}</span>
                <strong>{pricing.payNow > 0 ? precio(pricing.payNow) : 'S/ 0.00'}</strong>
              </div>

              <div className="cita-aside-info">
                <div className="urgencia-card">
                  <Icon name="siren" size={30} />
                  <h2>{t.urgenciaTitulo}</h2>
                  <p>{t.urgenciaTexto}</p>
                  <a className="btn btn-blanco btn-ancho" href={tel(clinica.telefonoUrgencias)}>
                    <span>{clinica.telefonoUrgencias}</span>
                    <Icon name="phone" size={18} />
                  </a>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </section>
      <PagoModal pagoPaso={pagoPaso} />
    </>
  )
}

function fechaTextoSafe(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso || ''
  return formatoFechaCorta(iso)
}

function FallbackWhatsApp({ c, t }) {
  const { clinica, servicios, waLink, tel } = c
  const [f, setF] = useState({ nombre: '', telefono: '', mascota: '', especie: 'Perro', servicio: '', fecha: '', hora: '', notas: '' })
  const [errores, setErrores] = useState({})
  const [hoy, setHoy] = useState('')
  const sinCitas = t.diasSinCitas ?? [0]

  useEffect(() => {
    setHoy(fechaLocal(new Date()))
  }, [])

  const opcionesServ = servicios.filter((s) => s.slug !== 'urgencias').map((s) => s.nombre)
  const set = (k) => (e) => {
    setF({ ...f, [k]: e.target.value })
    if (errores[k]) setErrores({ ...errores, [k]: undefined })
  }

  const enviar = (e) => {
    e.preventDefault()
    const err = {}
    if (f.nombre.trim().length < 2) err.nombre = 'Escribe tu nombre.'
    if (!/^[+\d][\d\s-]{6,17}$/.test(f.telefono.trim())) err.telefono = 'Escribe un teléfono válido.'
    if (f.mascota.trim().length < 1) err.mascota = 'Escribe el nombre de tu mascota.'
    if (!f.servicio) err.servicio = 'Elige un servicio.'
    if (!f.fecha) err.fecha = 'Elige una fecha.'
    else {
      const [a, m, d] = f.fecha.split('-').map(Number)
      if (sinCitas.includes(new Date(a, m - 1, d).getDay())) err.fecha = 'Elige otro día disponible.'
    }
    if (!f.hora) err.hora = 'Elige una hora.'
    setErrores(err)
    if (Object.keys(err).length) return
    const msg =
      `Hola ${clinica.nombre}, quiero agendar una cita:\n` +
      `• Nombre: ${f.nombre.trim()}\n• Teléfono: ${f.telefono.trim()}\n• Mascota: ${f.mascota.trim()} (${f.especie})\n` +
      `• Servicio: ${f.servicio}\n• Fecha: ${fechaTextoSafe(f.fecha)} a las ${f.hora}` +
      (f.notas.trim() ? `\n• Notas: ${f.notas.trim()}` : '')
    window.open(waLink(msg), '_blank', 'noopener,noreferrer')
  }

  const campo = (k, label, input) => (
    <label className={`campo ${errores[k] ? 'campo-error' : ''}`}>
      <span>{label}</span>
      {input}
      {errores[k] && <small role="alert">{errores[k]}</small>}
    </label>
  )

  return (
    <>
      <Seo titulo={t.seoTitulo} descripcion={t.seoDescripcion} ruta="/agendar" schema={schemaMigas(c, [{ nombre: 'Agendar cita', ruta: '/agendar' }])} />
      <CabeceraPagina etiqueta={t.etiqueta} titulo={t.titulo} texto={t.texto} />
      <section className="seccion crema">
        <div className="contenedor agendar">
          <Reveal as="form" className="form" onSubmit={enviar} noValidate>
            <div className="form-grid">
              {campo('nombre', 'Tu nombre', <input value={f.nombre} onChange={set('nombre')} maxLength={60} />)}
              {campo('telefono', 'Teléfono', <input value={f.telefono} onChange={set('telefono')} maxLength={18} inputMode="tel" />)}
              {campo('mascota', 'Nombre de tu mascota', <input value={f.mascota} onChange={set('mascota')} maxLength={40} />)}
              {campo('especie', 'Especie', <select value={f.especie} onChange={set('especie')}>{t.especies.map((ep) => <option key={ep}>{ep}</option>)}</select>)}
              {campo('servicio', 'Servicio', <select value={f.servicio} onChange={set('servicio')}><option value="">Elige un servicio</option>{opcionesServ.map((s) => <option key={s}>{s}</option>)}</select>)}
              {campo('fecha', 'Fecha', <input type="date" value={f.fecha} min={hoy || undefined} onChange={set('fecha')} />)}
              {campo('hora', 'Hora', <select value={f.hora} onChange={set('hora')}><option value="">Elige una hora</option>{t.horas.map((h) => <option key={h}>{h}</option>)}</select>)}
            </div>
            {campo('notas', 'Algo que debamos saber (opcional)', <textarea rows={3} value={f.notas} onChange={set('notas')} maxLength={400} />)}
            <button className="btn btn-primario btn-ancho" type="submit">
              <span>Enviar por WhatsApp</span>
              <Icon name="whatsapp" size={20} />
            </button>
          </Reveal>
          <Reveal delay={120} className="agendar-lado">
            <div className="urgencia-card">
              <Icon name="siren" size={36} />
              <h2>{t.urgenciaTitulo}</h2>
              <p>{t.urgenciaTexto}</p>
              <a className="btn btn-blanco btn-ancho" href={tel(clinica.telefonoUrgencias)}>
                <span>{clinica.telefonoUrgencias}</span>
                <Icon name="phone" size={18} />
              </a>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  )
}
