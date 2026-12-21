import { PANEL_ACTIVO, TIENDA_DEL_SISTEMA } from '../src/ajustes.js'

// Con el panel apagado, las funciones del servidor (/api y /media) no responden,
// salvo las rutas de tienda conectadas a KoraVet cuando TIENDA_DEL_SISTEMA está activo.
export async function onRequest({ request, next }) {
  const ruta = new URL(request.url).pathname
  if (TIENDA_DEL_SISTEMA && (ruta === '/api/catalogo' || ruta === '/api/packs' || ruta === '/api/sedes' || ruta.startsWith('/api/tienda/'))) return next()
  if (!PANEL_ACTIVO && /^\/(api|media)(\/|$)/.test(ruta)) return new Response('No encontrado', { status: 404, headers: { 'cache-control': 'no-store' } })
  return next()
}
