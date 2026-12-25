import QRCode from 'qrcode'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Icon from '../components/Icon'
import Seo from '../components/Seo'
import { CabeceraPagina } from '../components/ui'
import { useContenido } from '../contenido'
import { docTypeButtonLabel, docTypeTitle, downloadComprobantePdf } from '../lib/comprobantePdf'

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

const PASOS_PACK = [
  { key: 'paid', label: 'Pack pagado' },
  { key: 'delivered', label: 'Vinculado a mascota' },
]

const PASOS_CITA = [
  { key: 'paid', label: 'Cita confirmada' },
  { key: 'delivered', label: 'Atendida en clínica' },
]

const CLAVE_ULTIMO = 'vetcan-ultimo-pedido'

function leerUltimoPedido() {
  try {
    const raw = localStorage.getItem(CLAVE_ULTIMO)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    return parsed?.order_code && parsed?.t ? parsed : null
  } catch {
    return null
  }
}

function formatoFechaPeru(iso) {
  if (!iso) return ''
  try {
    return new Date(iso).toLocaleString('es-PE', { dateStyle: 'medium', timeStyle: 'short' })
  } catch {
    return iso
  }
}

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
  const [ultimo, setUltimo] = useState(null)
  const [codigoIn, setCodigoIn] = useState(codigoUrl)
  const [tokenIn, setTokenIn] = useState(tokenUrl)
  const [order, setOrder] = useState(null)
  const [qrSrc, setQrSrc] = useState('')
  const [loading, setLoading] = useState(false)
  const [busyPdf, setBusyPdf] = useState(false)
  const [err, setErr] = useState('')
  const pdfAutoRef = useRef(false)

  useEffect(() => {
    setListo(true)
    setUltimo(leerUltimoPedido())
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
      try {
        const guardado = { order_code: d.order.order_code, t, saved_at: Date.now() }
        localStorage.setItem(CLAVE_ULTIMO, JSON.stringify(guardado))
        setUltimo(guardado)
      } catch {
        /* almacenamiento no disponible */
      }
    } catch (e) {
      setErr(e.message)
      setOrder(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (codigoUrl && tokenUrl) void cargar(codigoUrl, tokenUrl)
    else {
      setOrder(null)
      setErr('')
    }
  }, [codigoUrl, tokenUrl, cargar])

  useEffect(() => {
    if (!order?.qr_token) return
    void QRCode.toDataURL(order.qr_token, { width: 220, margin: 1, errorCorrectionLevel: 'M' }).then(setQrSrc)
  }, [order?.qr_token])

  useEffect(() => {
    const elecWait = order?.invoice && ['pending', 'sent'].includes(order.invoice.electronic_status)
    if (!order || (['delivered', 'cancelled', 'expired'].includes(order.status) && !elecWait)) return
    const id = setInterval(() => {
      if (codigoUrl && tokenUrl) void cargar(codigoUrl, tokenUrl)
    }, elecWait ? 6000 : 20000)
    return () => clearInterval(id)
  }, [order, codigoUrl, tokenUrl, cargar])

  const descargarPdf = useCallback(async () => {
    if (!order || busyPdf) return
    setBusyPdf(true)
    try {
      await downloadComprobantePdf(order, clinica)
    } finally {
      setBusyPdf(false)
    }
  }, [order, busyPdf, clinica])

  useEffect(() => {
    if (order && params.get('pdf') === '1' && !pdfAutoRef.current) {
      pdfAutoRef.current = true
      void descargarPdf()
    }
  }, [order, params, descargarPdf])

  function buscar(e) {
    e.preventDefault()
    const rawCode = codigoIn.trim().toUpperCase()
    const cod = /^\d{1,4}$/.test(rawCode) ? `PED-${rawCode.padStart(4, '0')}` : rawCode
    if (!cod || !tokenIn.trim()) return
    setParams({ codigo: cod, t: tokenIn.trim() })
  }

  const esPack = order?.order_kind === 'pack'
  const esCita = order?.order_kind === 'booking'
  const pasos = esCita ? PASOS_CITA : esPack ? PASOS_PACK : order?.delivery_type === 'delivery' ? PASOS_DELIVERY : PASOS_RECOJO
  const pasoActual = order ? (esPack && ['auto_linked', 'manual_linked'].includes(order.link_status) ? 1 : indicePaso(order.status, pasos)) : 0

  return (
    <>
      <Seo titulo={`Sigue tu pedido · ${clinica.nombre}`} descripcion="Estado de tu pedido, código QR de recojo y rastreo en Jaén." ruta="/pedido" />
      <CabeceraPagina etiqueta="Seguimiento en vivo" titulo={listo && order ? `Pedido ${order.order_code}` : 'Sigue tu pedido'} texto="Consulta el estado de tu compra, muestra tu código QR al recoger o revisa la constancia de entrega." />
      <section className="seccion crema">
        <div className="contenedor">
          {!listo ? (
            <p>Cargando estado del pedido...</p>
          ) : !codigoUrl || !tokenUrl || err ? (
            <div className="pedido-buscar-wrap">
              {err && <p className="checkout-error" role="alert">{err}</p>}

              {ultimo && !err && (
                <div className="checkout-card pedido-reciente">
                  <div>
                    <span className="pedido-pagado">Último pedido en este equipo</span>
                    <h2>{ultimo.order_code}</h2>
                    <p className="nota">Vuelve directo a ver tu código QR o el estado actual sin escribir datos.</p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primario"
                    onClick={() => setParams({ codigo: ultimo.order_code, t: ultimo.t })}
                  >
                    <span>Ver QR y estado</span>
                    <Icon name="arrow" size={16} />
                  </button>
                </div>
              )}

              <form className="checkout-card pedido-buscar" onSubmit={buscar}>
                <h2>Consulta tu pedido o cita</h2>
                <p className="nota">Ingresa tu código (ej. <strong>PED-7K4M9Q</strong>, <strong>PACK-7K4M9Q</strong> o <strong>CITA-7K4M9Q</strong>) y el celular, DNI o RUC con el que reservaste.</p>
                <div className="campo-grid">
                  <label className="campo">
                    <span>Código de pedido, pack o cita *</span>
                    <input
                      required
                      value={codigoIn}
                      onChange={(e) => setCodigoIn(e.target.value.toUpperCase())}
                      placeholder="Ej. PED-7K4M9Q o CITA-7K4M9Q"
                    />
                  </label>
                  <label className="campo">
                    <span>Celular / DNI / RUC (o clave de rastreo) *</span>
                    <input
                      required
                      value={tokenIn}
                      onChange={(e) => setTokenIn(e.target.value)}
                      placeholder="Ej. 942000111, DNI o RUC"
                    />
                  </label>
                </div>
                <div className="pedido-buscar-acciones">
                  <button type="submit" className="btn btn-primario">Consultar pedido</button>
                  <Link className="btn btn-secundario" to="/tienda">Volver a la tienda</Link>
                </div>
              </form>
            </div>
          ) : loading && !order ? (
            <p>Cargando estado del pedido...</p>
          ) : order ? (
            <div className="checkout-grid">
              <div className="checkout-card">
                <div className="pedido-head">
                  <div>
                    <span className="pedido-pagado">
                      {order.payment_status === 'paid'
                        ? esCita && Number(order.booking_balance_due || 0) > 0
                          ? `ADELANTO PAGADO · ${precio(order.total)}`
                          : Number(order.total) <= 0
                            ? 'RESERVA CONFIRMADA'
                            : `PAGADO · ${precio(order.total)}`
                        : 'Pendiente de pago'}
                    </span>
                    <h2>{order.order_code}</h2>
                    {order.payment_method_label && <small>{order.payment_method_label}</small>}
                  </div>
                  <div className="pedido-head-acciones">
                    <button type="button" className="btn btn-secundario btn-chico" onClick={() => void cargar(codigoUrl, tokenUrl)}>
                      Actualizar estado
                    </button>
                    <button type="button" className="link-simple" onClick={() => setParams({})}>
                      Consultar otro pedido
                    </button>
                  </div>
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

                {esPack && order.status === 'delivered' && (
                  <div className="pedido-evidencia">
                    <div>
                      <h3>Pack activado en {order.linked_pet_name || order.pet_name || 'tu mascota'}</h3>
                      {order.delivered_at && (
                        <p><strong>Activación:</strong> {formatoFechaPeru(order.delivered_at)}</p>
                      )}
                      {order.delivered_by_name && (
                        <p><strong>Confirmado por:</strong> {order.delivered_by_name}</p>
                      )}
                      {order.subsidiary_name && (
                        <p><strong>Sede:</strong> {order.subsidiary_name}</p>
                      )}
                    </div>
                  </div>
                )}

                {!esPack && !esCita && order.status === 'delivered' && (
                  <div className="pedido-evidencia">
                    <div>
                      <h3>Pedido entregado / recepcionado</h3>
                      {order.delivered_at && (
                        <p><strong>Fecha y hora:</strong> {formatoFechaPeru(order.delivered_at)}</p>
                      )}
                      {(order.delivered_by_name || order.courier_name) && (
                        <p><strong>Entregado por:</strong> {order.delivered_by_name || order.courier_name}</p>
                      )}
                    </div>
                    {order.delivery_photo_url && (
                      <a href={order.delivery_photo_url} target="_blank" rel="noopener noreferrer" className="pedido-evidencia-foto">
                        <img src={order.delivery_photo_url} alt={`Constancia de entrega ${order.order_code}`} />
                        <span>Ver foto completa</span>
                      </a>
                    )}
                  </div>
                )}

                {esCita && order.status === 'delivered' && (
                  <div className="pedido-evidencia">
                    <div>
                      <h3>Cita atendida en clínica</h3>
                      {order.booking_start_at && (
                        <p><strong>Horario reservado:</strong> {formatoFechaPeru(order.booking_start_at)}</p>
                      )}
                      {order.subsidiary_name && (
                        <p><strong>Sede:</strong> {order.subsidiary_name}</p>
                      )}
                    </div>
                  </div>
                )}

                {esCita && order.payment_status === 'paid' && order.status !== 'delivered' && (
                  <div className="pedido-qr-box">
                    {qrSrc && <img src={qrSrc} alt={`QR cita ${order.order_code}`} />}
                    <div>
                      <h3>Tu cita ya está separada en agenda</h3>
                      <p><strong>Servicio:</strong> {order.booking_type_name || 'Cita veterinaria'}</p>
                      {order.booking_start_at && (
                        <p><strong>Fecha y hora:</strong> {formatoFechaPeru(order.booking_start_at)}</p>
                      )}
                      <p><strong>Mascota:</strong> {order.pet_name || 'Mascota'}{order.pet_species_name ? ` (${order.pet_species_name})` : ''}</p>
                      {Number(order.booking_balance_due || 0) > 0 && (
                        <p><strong>Saldo a completar en clínica:</strong> {precio(order.booking_balance_due)}</p>
                      )}
                      <p><strong>Sede:</strong> {order.pickup_address || clinica.direccion}</p>
                    </div>
                  </div>
                )}

                {esPack && order.payment_status === 'paid' && order.status !== 'delivered' && (
                  <div className="pedido-qr-box">
                    {qrSrc && <img src={qrSrc} alt={`QR pack ${order.order_code}`} />}
                    <div>
                      <h3>Presenta tu DNI o este QR en recepción</h3>
                      <p>Tu pack ya está pagado. Al llegar con <strong>{order.pet_name || 'tu mascota'}</strong>, lo vincularemos en 1 clic a su ficha médica para aplicar todos tus beneficios.</p>
                      {order.subsidiary_name && <p><strong>Sede:</strong> {order.subsidiary_name} ({order.pickup_address || clinica.direccion})</p>}
                    </div>
                  </div>
                )}

                {!esPack && !esCita && order.delivery_type === 'pickup' && order.payment_status === 'paid' && order.status !== 'delivered' && (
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

                {order.payment_status === 'paid' && (
                  <div className="pedido-comprobante-box">
                    <div>
                      <span className="pedido-comp-tipo">
                        {docTypeTitle(order.invoice?.document_type || order.requested_doc_type || '00')}
                        {order.invoice?.label ? ` · ${order.invoice.label}` : order.invoice_label ? ` · ${order.invoice_label}` : ''}
                      </span>
                      <p className="nota">
                        {order.invoice?.document_type === '01' || order.invoice?.document_type === '03'
                          ? order.invoice?.electronic_status === 'accepted'
                            ? 'Comprobante aceptado por SUNAT.'
                            : order.invoice?.electronic_status === 'rejected'
                              ? 'Comprobante observado por SUNAT — contacta a la clínica.'
                              : 'Comprobante emitido · en validación con SUNAT.'
                          : 'Comprobante de compra emitido por la clínica.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn btn-primario"
                      disabled={busyPdf}
                      onClick={() => void descargarPdf()}
                    >
                      <span>{busyPdf ? 'Generando PDF...' : docTypeButtonLabel(order.invoice?.document_type || order.requested_doc_type || '00')}</span>
                      <Icon name="arrow" size={16} />
                    </button>
                  </div>
                )}

                {!esPack && !esCita && order.delivery_type === 'delivery' && (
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
                <h2>{esCita ? 'Detalle de la cita' : esPack ? 'Detalle del pack' : 'Detalle de compra'}</h2>
                <p className="nota"><strong>Comprador:</strong> {order.customer_name}</p>
                {order.customer_doc_number && (
                  <p className="nota">
                    <strong>{order.customer_doc_type === '6' || order.customer_doc_number.length === 11 ? 'RUC' : 'DNI'}:</strong>{' '}
                    {order.customer_doc_number}
                  </p>
                )}
                {(order.invoice?.customer_address || order.customer_address) && (
                  <p className="nota"><strong>Dirección fiscal:</strong> {order.invoice?.customer_address || order.customer_address}</p>
                )}
                {order.pet_owner_dni && order.pet_owner_dni !== order.customer_doc_number && (
                  <p className="nota"><strong>DNI del tutor:</strong> {order.pet_owner_dni}</p>
                )}
                {(esPack || esCita) && order.pet_name && (
                  <p className="nota"><strong>Mascota indicada:</strong> {order.pet_name}{order.pet_species_name ? ` (${order.pet_species_name})` : ''}</p>
                )}
                {esCita && order.booking_start_at && (
                  <p className="nota"><strong>Horario de cita:</strong> {formatoFechaPeru(order.booking_start_at)}</p>
                )}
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
                {esCita && Number(order.booking_service_price || 0) > 0 && (
                  <div className="resumen-linea">
                    <span>Precio total del servicio</span>
                    <span>{precio(order.booking_service_price)}</span>
                  </div>
                )}
                {Number(order.delivery_fee) > 0 && (
                  <div className="resumen-linea">
                    <span>Delivery ({order.delivery_zone})</span>
                    <span>{precio(order.delivery_fee)}</span>
                  </div>
                )}
                <div className="resumen-total">
                  <span>{esCita && Number(order.booking_balance_due || 0) > 0 ? 'Adelanto pagado' : 'Total pagado'}</span>
                  <strong>{precio(order.total)}</strong>
                </div>
                {esCita && Number(order.booking_balance_due || 0) > 0 && (
                  <div className="resumen-linea" style={{ marginBottom: 12 }}>
                    <strong>Saldo a pagar en clínica</strong>
                    <strong>{precio(order.booking_balance_due)}</strong>
                  </div>
                )}
                {order.payment_status === 'paid' && (
                  <button
                    type="button"
                    className="btn btn-primario btn-ancho"
                    style={{ marginBottom: 10 }}
                    disabled={busyPdf}
                    onClick={() => void descargarPdf()}
                  >
                    <span>{busyPdf ? 'Generando PDF...' : docTypeButtonLabel(order.invoice?.document_type || order.requested_doc_type || '00')}</span>
                  </button>
                )}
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
