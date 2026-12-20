import { aleatorio, error, exigirSesion, json } from '../../server/util.js'

// Sube una imagen a R2. El panel ya la reduce y la convierte a WebP antes de enviarla.
const TIPOS = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png' }
const MAX = 5 * 1024 * 1024

export async function onRequestPost(context) {
  const { env, request } = context
  const { respuesta } = await exigirSesion(context)
  if (respuesta) return respuesta
  if (Number(request.headers.get('content-length') || 0) > MAX + 10000) return error('La imagen pesa más de 5 MB.')

  const form = await request.formData().catch(() => null)
  const archivo = form?.get('archivo')
  if (!archivo || typeof archivo === 'string') return error('No llegó ninguna imagen.')
  const ext = TIPOS[archivo.type]
  if (!ext) return error('Formato no permitido. Usa JPG, PNG o WebP.')
  if (archivo.size > MAX) return error('La imagen pesa más de 5 MB.')

  // Revisa la "firma" del archivo, no solo lo que dice el navegador.
  const cabeza = new Uint8Array(await archivo.slice(0, 12).arrayBuffer())
  const es = (...b) => b.every((x, i) => x === null || cabeza[i] === x)
  const valido =
    (ext === 'jpg' && es(0xff, 0xd8, 0xff)) ||
    (ext === 'png' && es(0x89, 0x50, 0x4e, 0x47)) ||
    (ext === 'webp' && es(0x52, 0x49, 0x46, 0x46, null, null, null, null, 0x57, 0x45, 0x42, 0x50))
  if (!valido) return error('El archivo no es una imagen válida.')

  const clave = `img/${new Date().toISOString().slice(0, 7)}/${aleatorio(12)}.${ext}`
  await env.MEDIA.put(clave, archivo.stream(), { httpMetadata: { contentType: archivo.type } })
  return json({ ok: true, url: `/media/${clave}` })
}
