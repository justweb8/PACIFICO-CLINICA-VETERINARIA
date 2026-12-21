import { error, json } from '../../../server/util.js'
import { rpc } from './_koravet.js'

// POST /api/tienda/documento: consulta DNI (RENIEC) o RUC (SUNAT) vía KoraVet sin exponer tokens.
export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json()
    const { sedeSlug, type, number } = body || {}
    const doc = await rpc(
      env,
      'web_lookup_document',
      {
        p_type: type || '',
        p_number: number || '',
      },
      true,
      sedeSlug,
    )
    return json({ ok: true, doc })
  } catch (e) {
    return error(e.message || 'No pudimos consultar el documento.', 400)
  }
}
