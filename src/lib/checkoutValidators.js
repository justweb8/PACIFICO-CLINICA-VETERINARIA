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
