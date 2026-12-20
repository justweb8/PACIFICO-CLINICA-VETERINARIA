import { error, json } from '../../../server/util.js'
import { rpc } from './_koravet.js'

// GET /api/tienda/config: devuelve zonas de entrega en Jaén, recojo y llave pública de pasarela (sin secretos).
export async function onRequestGet({ request, env }) {
  try {
    const sede = new URL(request.url).searchParams.get('sede')
    const cfg = await rpc(env, 'web_store_public_config', {}, false, sede)
    if (!cfg) return error('Tienda no autorizada o desactivada.', 403)
    return json(cfg)
  } catch (e) {
    return error(e.message || 'No pudimos consultar la configuración de la tienda.', 502)
  }
}
