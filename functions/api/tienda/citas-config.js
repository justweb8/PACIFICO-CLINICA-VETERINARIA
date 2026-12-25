import { error, json } from '../../../server/util.js'
import { rpc } from './_koravet.js'

// GET /api/tienda/citas-config: servicios agendables activos (Consulta, Baño, etc.) con precios y adelanto.
export async function onRequestGet({ request, env }) {
  try {
    const sede = new URL(request.url).searchParams.get('sede')
    const data = await rpc(env, 'web_booking_catalog', {}, true, sede)
    return json(data || { enabled: false, types: [], species: [] })
  } catch (e) {
    return error(e.message || 'No pudimos cargar los servicios agendables.', 502)
  }
}
