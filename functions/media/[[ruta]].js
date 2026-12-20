// Sirve las imágenes subidas desde el panel (guardadas en R2).
export async function onRequestGet({ env, params }) {
  const clave = (params.ruta || []).join('/')
  if (!/^img\/[\w-]+\/[\w-]+\.(webp|jpg|png)$/.test(clave)) return new Response('No encontrado', { status: 404 })
  const obj = await env.MEDIA.get(clave)
  if (!obj) return new Response('No encontrado', { status: 404 })
  return new Response(obj.body, {
    headers: {
      'content-type': obj.httpMetadata?.contentType || 'application/octet-stream',
      // El nombre es único: si la imagen cambia, cambia la dirección.
      'cache-control': 'public, max-age=31536000, immutable',
      'x-content-type-options': 'nosniff',
      etag: obj.httpEtag,
    },
  })
}
