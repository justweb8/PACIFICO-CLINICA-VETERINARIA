import { error, json } from '../../../server/util.js'
import { rpc } from './_koravet.js'

// GET /api/tienda/citas-horarios?typeId=...&date=YYYY-MM-DD: horarios realmente libres (sin cruces ni holds).
export async function onRequestGet({ request, env }) {
  try {
    const sp = new URL(request.url).searchParams
    const typeId = sp.get('typeId')
    const date = sp.get('date')
    const sede = sp.get('sede')
    if (!typeId || !date) return error('Faltan parámetros typeId y date.', 400)
    const slots = await rpc(env, 'web_booking_slots', { p_type: typeId, p_date: date }, true, sede)
    return json({ slots: Array.isArray(slots) ? slots : [] })
  } catch (e) {
    return error(e.message || 'No pudimos consultar horarios disponibles.', 400)
  }
}
