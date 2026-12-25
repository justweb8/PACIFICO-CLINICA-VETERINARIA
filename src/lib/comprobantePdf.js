import QRCode from 'qrcode'

const TEAL = [13, 148, 136]
const DARK = [15, 23, 42]
const MUTED = [100, 116, 139]

function fmtMoney(n) {
  return `S/ ${Number(n || 0).toFixed(2)}`
}

function fmtDatePe(iso) {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleString('es-PE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return String(iso)
  }
}

export function docTypeTitle(documentType) {
  if (documentType === '01') return 'FACTURA ELECTRÓNICA'
  if (documentType === '03') return 'BOLETA DE VENTA ELECTRÓNICA'
  return 'NOTA DE VENTA'
}

export function docTypeButtonLabel(documentType) {
  if (documentType === '01') return 'Descargar Factura (PDF)'
  if (documentType === '03') return 'Descargar Boleta (PDF)'
  return 'Descargar Comprobante (PDF)'
}

export async function downloadComprobantePdf(order, clinica = {}) {
  const inv = order?.invoice
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ])

  const docType = inv?.document_type || order?.requested_doc_type || '00'
  const isElec = docType === '01' || docType === '03'
  const series = inv?.series || (docType === '01' ? 'F001' : docType === '03' ? 'B001' : 'NV01')
  const numStr = inv?.number != null ? String(inv.number).padStart(docType === '00' ? 6 : 8, '0') : '000001'
  const label = inv?.label || `${series}-${numStr}`

  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const w = doc.internal.pageSize.getWidth()
  const left = 40
  const right = w - 40
  const boxW = 195
  const boxX = right - boxW

  // Encabezado emisor
  doc.setFillColor(...TEAL)
  doc.rect(left, 36, 6, 64, 'F')

  doc.setTextColor(...DARK)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  const emitterName = inv?.company_name || clinica?.nombre || 'Clínica Veterinaria'
  const emitterLines = doc.splitTextToSize(emitterName, boxX - left - 24)
  doc.text(emitterLines, left + 16, 52)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(...MUTED)
  let hy = 52 + emitterLines.length * 14 + 2
  const emitterAddr = inv?.company_address || order?.pickup_address || clinica?.direccion
  if (emitterAddr) {
    const addrLines = doc.splitTextToSize(emitterAddr, boxX - left - 24)
    doc.text(addrLines, left + 16, hy)
    hy += addrLines.length * 12
  }
  const emitterPhone = inv?.company_phone || clinica?.telefonoDisplay
  if (emitterPhone) {
    doc.text(`Tel: ${emitterPhone}`, left + 16, hy)
    hy += 12
  }
  if (order?.subsidiary_name) {
    doc.text(`Sede: ${order.subsidiary_name}`, left + 16, hy)
  }

  // Recuadro derecho RUC + Serie-Correlativo
  doc.setDrawColor(...TEAL)
  doc.setLineWidth(1.2)
  doc.roundedRect(boxX, 36, boxW, 74, 6, 6, 'S')

  doc.setTextColor(...DARK)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9.5)
  doc.text(`RUC: ${inv?.company_ruc || '—'}`, boxX + boxW / 2, 55, { align: 'center' })

  doc.setFillColor(...TEAL)
  doc.rect(boxX, 63, boxW, 20, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(8.5)
  doc.text(docTypeTitle(docType), boxX + boxW / 2, 76, { align: 'center' })

  doc.setTextColor(...DARK)
  doc.setFontSize(12)
  doc.text(label, boxX + boxW / 2, 100, { align: 'center' })

  // Bloque receptor
  const custY = Math.max(126, hy + 20)
  doc.setFillColor(248, 250, 252)
  doc.setDrawColor(226, 232, 240)
  doc.setLineWidth(0.8)
  doc.roundedRect(left, custY, right - left, 78, 6, 6, 'FD')

  doc.setFontSize(9)
  const docNum = inv?.customer_doc_number || order?.customer_doc_number
  const docKind =
    inv?.customer_doc_type === '6' || (docNum && docNum.length === 11)
      ? 'RUC'
      : docNum && docNum.length === 8
        ? 'DNI'
        : 'Doc.'
  const custName = inv?.customer_name || order?.customer_name || 'Cliente'
  const custAddr = inv?.customer_address || order?.customer_address || order?.delivery_address || '—'

  const writePair = (lbl, val, x, y, maxW) => {
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...MUTED)
    doc.text(lbl, x, y)
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(...DARK)
    const clipped = doc.splitTextToSize(String(val || '—'), maxW)[0] || '—'
    doc.text(clipped, x + 76, y)
  }

  writePair('Señor(es):', custName, left + 12, custY + 20, 255)
  writePair(`${docKind}:`, docNum || '—', left + 350, custY + 20, 120)
  writePair('Dirección:', custAddr, left + 12, custY + 38, 255)
  writePair('Fecha:', fmtDatePe(inv?.emitted_at || order?.paid_at || order?.created_at), left + 350, custY + 38, 120)
  writePair(order?.order_kind === 'booking' ? 'Código cita:' : 'Pedido web:', order?.order_code || '—', left + 12, custY + 56, 255)
  writePair('Moneda:', 'Soles (PEN)', left + 350, custY + 56, 120)

  // Detalle de ítems + delivery / saldo de cita si aplica
  const rows = (order?.items || []).map((it) => [
    String(it.quantity),
    it.item_name + (Number(it.discount_percent) > 0 ? ` (-${Number(it.discount_percent)}% web)` : ''),
    fmtMoney(it.unit_price),
    fmtMoney(it.line_total),
  ])
  if (order?.order_kind === 'booking' && order?.booking_start_at) {
    rows.push([
      '1',
      `Cita: ${fmtDatePe(order.booking_start_at)}${order.pet_name ? ` · Mascota: ${order.pet_name}` : ''}`,
      '—',
      'Confirmada',
    ])
  }
  if (Number(order?.delivery_fee) > 0) {
    rows.push(['1', `Servicio de delivery (${order.delivery_zone || order.delivery_city || 'Jaén'})`, fmtMoney(order.delivery_fee), fmtMoney(order.delivery_fee)])
  }

  autoTable(doc, {
    startY: custY + 94,
    head: [['Cant.', 'Descripción', 'P. Unit.', 'Importe']],
    body: rows,
    theme: 'grid',
    headStyles: { fillColor: TEAL, textColor: 255, fontSize: 9, fontStyle: 'bold' },
    bodyStyles: { fontSize: 9, textColor: DARK },
    columnStyles: {
      0: { halign: 'center', cellWidth: 46 },
      1: { cellWidth: 'auto' },
      2: { halign: 'right', cellWidth: 78 },
      3: { halign: 'right', cellWidth: 78 },
    },
    margin: { left, right: 40 },
  })

  const afterTableY = (doc.lastAutoTable?.finalY || custY + 180) + 18
  const totTotal = Number(inv?.total ?? order?.total ?? 0)
  const totTaxed = Number(inv?.taxed_value ?? 0)
  const totExempt = Number(inv?.exempt_value ?? 0)
  const totUnaff = Number(inv?.unaffected_value ?? 0)
  const totTax = Number(inv?.tax_net ?? 0)

  // Totales a la derecha
  let ty = afterTableY
  const txLabel = right - 180
  const writeTot = (lbl, val, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal')
    doc.setFontSize(bold ? 11 : 9.5)
    doc.setTextColor(...(bold ? TEAL : MUTED))
    doc.text(lbl, txLabel, ty)
    doc.setTextColor(...DARK)
    doc.text(val, right, ty, { align: 'right' })
    ty += bold ? 18 : 15
  }

  if (isElec) {
    if (totTaxed > 0 || totTax > 0) writeTot('Op. Gravada:', fmtMoney(totTaxed))
    if (totExempt > 0) writeTot('Op. Exonerada:', fmtMoney(totExempt))
    if (totUnaff > 0) writeTot('Op. Inafecta:', fmtMoney(totUnaff))
    writeTot('IGV (18%):', fmtMoney(totTax))
  }
  writeTot(order?.order_kind === 'booking' && Number(order?.booking_balance_due || 0) > 0 ? 'ADELANTO PAGADO:' : 'TOTAL A PAGAR:', fmtMoney(totTotal), true)
  if (order?.order_kind === 'booking' && Number(order?.booking_balance_due || 0) > 0) {
    writeTot('Saldo en clínica:', fmtMoney(order.booking_balance_due))
  }

  // QR + constancia electrónica a la izquierda
  const qrPayload = isElec
    ? `${inv?.company_ruc || ''}|${docType}|${series}|${numStr}|${totTax.toFixed(2)}|${totTotal.toFixed(2)}|${(inv?.emitted_at || '').slice(0, 10)}|${inv?.customer_doc_type || '0'}|${docNum || '0'}|`
    : order?.qr_token || order?.order_code || label
  try {
    const qrDataUrl = await QRCode.toDataURL(qrPayload, { width: 160, margin: 1, errorCorrectionLevel: 'M' })
    doc.addImage(qrDataUrl, 'PNG', left, afterTableY - 6, 78, 78)
  } catch {
    /* continuar sin imagen QR si falla */
  }

  const infoX = left + 92
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.setTextColor(...DARK)
  if (isElec) {
    const st = inv?.electronic_status
    const stText =
      st === 'accepted'
        ? 'Comprobante aceptado por SUNAT'
        : st === 'sent'
          ? 'Enviado a SUNAT (en validación)'
          : st === 'rejected'
            ? 'Observado por SUNAT — contacta a la clínica'
            : 'Comprobante emitido · en cola de validación SUNAT'
    doc.text(stText, infoX, afterTableY + 8)
  } else {
    doc.text('Documento de venta interno (no electrónico)', infoX, afterTableY + 8)
  }

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(...MUTED)
  if (inv?.electronic_hash) {
    doc.text(`Resumen SUNAT (Hash): ${inv.electronic_hash}`, infoX, afterTableY + 23)
  }
  if (order?.payment_method_label) {
    doc.text(`Medio de pago: ${order.payment_method_label}`, infoX, afterTableY + 36)
  }
  doc.text('Representación impresa generada desde la tienda web.', infoX, afterTableY + 49)

  doc.save(`${label}.pdf`)
}
