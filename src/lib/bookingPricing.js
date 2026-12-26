export const ESPECIES_OPTS = [
  { id: '1', label: 'Canino (Perro)', group: 'dog' },
  { id: '2', label: 'Felino (Gato)', group: 'cat' },
  { id: '3', label: 'Ave / Otro', group: 'other' },
  { id: '4', label: 'Conejo', group: 'other' },
  { id: '5', label: 'Hámster', group: 'other' },
]

export function resolveBookingPricing(srv, speciesId, size, coat) {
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
