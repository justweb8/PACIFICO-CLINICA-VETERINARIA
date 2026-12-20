// Mezcla el contenido guardado en el panel sobre el original: si una versión nueva de la página
// agrega campos que el panel todavía no tiene, se usan los valores originales y nada se rompe.
export function combinar(base, guardado) {
  if (guardado === undefined || guardado === null) return base
  if (Array.isArray(base) || typeof base !== 'object' || base === null) return guardado
  if (typeof guardado !== 'object' || Array.isArray(guardado)) return base
  const r = { ...guardado }
  for (const k of Object.keys(base)) r[k] = combinar(base[k], guardado[k])
  return r
}
