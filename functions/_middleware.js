import { PANEL_ACTIVO } from '../src/ajustes.js'

// Con el panel apagado, las funciones del servidor (/api y /media) no responden; la página sigue normal.
export async function onRequest({ request, next }) {
  const ruta = new URL(request.url).pathname
  if (!PANEL_ACTIVO && /^\/(api|media)(\/|$)/.test(ruta)) return new Response('No encontrado', { status: 404, headers: { 'cache-control': 'no-store' } })
  return next()
}
