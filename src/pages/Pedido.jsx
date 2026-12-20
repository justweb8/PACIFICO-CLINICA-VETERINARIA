import QRCode from 'qrcode'
import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Icon from '../components/Icon'
import Seo from '../components/Seo'
import { CabeceraPagina } from '../components/ui'
import { useContenido } from '../contenido'

const PASOS_RECOJO = [
  { key: 'paid', label: 'Pagado' },
  { key: 'preparing', label: 'Preparando' },
  { key: 'ready', label: 'Listo para recoger' },
  { key: 'delivered', label: 'Entregado' },
]

const PASOS_DELIVERY = [
  { key: 'paid', label: 'Pagado' },
  { key: 'preparing', label: 'Preparando' },
  { key: 'on_the_way', label: 'En camino (Jaén)' },
  { key: 'delivered', label: 'Entregado' },
]

function indicePaso(status, pasos) {
  if (status === 'ready' && pasos === PASOS_DELIVERY) return 1
  const idx = pasos.findIndex((p) => p.key === status)
  return idx >= 0 ? idx : 0
}

export function Component() {
  const [params, setParams] = useSearchParams()
  const { precio, clinica, waLink } = useContenido()
  const codigoUrl = params.get('codigo') || ''
  const tokenUrl = params.get('t') || ''

  const [listo, setListo] = useState(false)
  const [codigoIn, setCodigoIn] = useState(codigoUrl)
  const [tokenIn, setTokenIn] = useState(tokenUrl)
  const [order, setOrder] = useState(null)
  const [qrSrc, setQrSrc] = useState('')
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState('')

  useEffect(() => {
    setListo(true)
  }, [])

  const cargar = useCallback(async (c, t) => {
    if (!c || !t) return
    setLoading(true)
    setErr('')
    try {
      const r = await fetch(`/api/tienda/pedido?codigo=${encodeURIComponent(c)}&t=${encodeURIComponent(t)}`, {
        headers: { accept: 'application/json' },
      })
      const d = await r.json()
      if (!r.ok || !d.order) throw new Error(d?.error || 'Pedido no encontrado.')
      setOrder(d.order)
    } catch (e) {
      setErr(e.message)
      setOrder(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (codigoUrl && tokenUrl) void cargar(codigoUrl, tokenUrl)
  }, [codigoUrl, tokenUrl, cargar])

  useEffect(() => {
    if (!order?.qr_token) return
    void QRCode.toDataURL(order.qr_token, { width: 220, margin: 1, errorCorrectionLevel: 'M' }).then(setQrSrc)
  }, [order?.qr_token])

  useEffect(() => {
    if (!order || ['delivered', 'cancelled', 'expired'].includes(order.status)) return
    const id = setInterval(() => {
      if (codigoUrl && tokenUrl) void cargar(codigoUrl, tokenUrl)
    }, 20000)
    return () => clearInterval(id)
  }, [order, codigoUrl, tokenUrl, cargar])

  function buscar(e) {
    e.preventDefault()
    if (!codigoIn.trim() || !tokenIn.trim()) return
    setParams({ codigo: codigoIn.trim().toUpperCase(), t: tokenIn.trim() })
  }

  const pasos = order?.delivery_type === 'delivery' ? PASOS_DELIVERY : PASOS_RECOJO
  const pasoActual = order ? indicePaso(order.status, pasos) : 0

  return (
    <>
      <Seo titulo={`Seguimiento de pedido · ${clinica.nombre}`} descripcion="Estado de tu pedido, código QR de recojo y rastreo en Jaén." ruta="/pedido" />
      <CabeceraPagina etiqueta="Seguimiento en vivo" titulo={listo && order ? `Pedido ${order.order_code}` : 'Rastrea tu pedido'} texto="Presenta tu QR al recoger en clínica o sigue el envío en tiempo real dentro de Jaén." />
      <section className="seccion crema">
        <div className="contenedor">
          {!listo ? (
            <p>Cargando estado del pedido...</p>
          ) : !codigoUrl || !tokenUrl ? (
            <form className="checkout-card pedido-buscar" onSubmit={buscar}>
              <h2>Ingresa los datos de tu correo</h2>
              <div className="campo-grid">
                <label className="campo">
                  <span>Código de pedido</span>
                  <input required value={codigoIn} onChange={(e) => setCodigoIn(e.target.value)} placeholder="Ej. PED-0001" />
                </label>
                <label className="campo">
                  <span>Clave de rastreo</span>
                  <input required value={tokenIn} onChange={(e) => setTokenIn(e.target.value)} placeholder="Pegar token del correo" />
                </label>
              </div>
              <button type="submit" className="btn btn-primario">Consultar pedido</button>
            </form>
          ) : loading && !order ? (
            <p>Cargando estado del pedido...</p>
          ) : err ? (
            <div className="checkout-card">
              <p className="checkout-error">{err}</p>
              <Link className="btn btn-secundario" to="/tienda">Volver a la tienda</Link>
            </div>
          ) : order ? (
            <div className="checkout-grid">
              <div className="checkout-card">
                <div className="pedido-head">
                  <div>
                    <span className="pedido-pagado">
                      {order.payment_status === 'paid' ? `PAGADO · ${precio(order.total)}` : 'Pendiente de pago'}
                    </span>
                    <h2>{order.order_code}</h2>
                    {order.payment_method_label && <small>{order.payment_method_label}</small>}
                  </div>
                  <button type="button" className="btn btn-secundario btn-chico" onClick={() => void cargar(codigoUrl, tokenUrl)}>
                    Actualizar estado
                  </button>
                </div>

                {!['cancelled', 'expired'].includes(order.status) ? (
                  <ol className="timeline">
                    {pasos.map((p, idx) => (
                      <li key={p.key} className={idx <= pasoActual ? 'ok' : ''}>
                        <span className="tl-dot">{idx + 1}</span>
                        <span>{p.label}</span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="checkout-error">Este pedido fue {order.status === 'expired' ? 'expirado por falta de pago' : 'anulado'}.</p>
                )}

                {order.delivery_type === 'pickup' && order.payment_status === 'paid' && (
                  <div className="pedido-qr-box">
                    {qrSrc && <img src={qrSrc} alt={`QR pedido ${order.order_code}`} />}
                    <div>
                      <h3>Muestra este QR en recepción</h3>
                      <p>El personal lo escaneará para verificar que ya pagaste y entregarte tus productos al instante.</p>
                      <p><strong>Sede:</strong> {order.pickup_address || clinica.direccion}</p>
                      {order.pickup_hours && <p><strong>Horario:</strong> {order.pickup_hours}</p>}
                    </div>
                  </div>
                )}

                {order.delivery_type === 'delivery' && (
                  <div className="pedido-delivery-box">
                    <h3>Delivery en {order.delivery_city || 'Jaén'}</h3>
                    <p><strong>Zona:</strong> {order.delivery_zone}</p>
                    <p><strong>Dirección:</strong> {order.delivery_address}{order.delivery_reference ? ` · Ref: ${order.delivery_reference}` : ''}</p>
                    {order.courier_name && (
                      <p><strong>Repartidor:</strong> {order.courier_name}{order.courier_phone ? ` (${order.courier_phone})` : ''}</p>
                    )}
                  </div>
                )}
              </div>

              <aside className="resumen-box">
                <h2>Detalle de compra</h2>
                <p className="nota"><strong>Comprador:</strong> {order.customer_name}</p>
                {order.notes && (
                  <p className="nota"><strong>Detalle indicado:</strong> {order.notes}</p>
                )}
                <ul>
                  {order.items.map((it) => (
                    <li key={it.id}>
                      <span>{it.quantity} × {it.item_name}</span>
                      <strong>{precio(it.line_total)}</strong>
                    </li>
                  ))}
                </ul>
                {Number(order.delivery_fee) > 0 && (
                  <div className="resumen-linea">
                    <span>Delivery ({order.delivery_zone})</span>
                    <span>{precio(order.delivery_fee)}</span>
                  </div>
                )}
                <div className="resumen-total">
                  <span>Total pagado</span>
                  <strong>{precio(order.total)}</strong>
                </div>
                <a
                  className="btn btn-secundario btn-ancho"
                  href={waLink(`Hola ${clinica.nombre}, consulto por mi pedido ${order.order_code}.`)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <span>Consultar por WhatsApp</span>
                  <Icon name="whatsapp" size={18} />
                </a>
              </aside>
            </div>
          ) : null}
        </div>
      </section>
    </>
  )
}
