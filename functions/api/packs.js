import { SISTEMA_CLAVE, SISTEMA_URL, TIENDA_CODIGO, TIENDA_DEL_SISTEMA } from '../../src/ajustes.js'
import { json } from '../../server/util.js'
import { resolveSlug } from './tienda/_koravet.js'

// GET /api/packs: devuelve los planes / packs marcados para la web en KoraVet (por clínica y sede).
export async function onRequestGet({ request, env }) {
  if (!TIENDA_DEL_SISTEMA || !TIENDA_CODIGO) {
    return json({ enabled: false, source: 'static', items: [] })
  }
  const clave = env.SISTEMA_CLAVE_WEB
  if (!clave) {
    return json({ error: 'Falta la variable secreta SISTEMA_CLAVE_WEB en Cloudflare.' }, 403)
  }

  let slug = TIENDA_CODIGO
  try {
    const requestedSede = new URL(request.url).searchParams.get('sede')
    slug = await resolveSlug(env, requestedSede)
  } catch (e) {
    return json({ error: e.message || 'Sede no válida.' }, 403)
  }

  const r = await fetch(`${SISTEMA_URL}/rest/v1/rpc/web_packs`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      apikey: SISTEMA_CLAVE,
      authorization: `Bearer ${SISTEMA_CLAVE}`,
    },
    body: JSON.stringify({ p_slug: slug, p_token: clave }),
  })
  if (!r.ok) {
    return json({ error: 'No pudimos consultar los packs en KoraVet.' }, 502)
  }
  const data = await r.json()
  if (!data || !Array.isArray(data.items)) {
    return json({ error: 'Sin acceso a los packs de esta clínica.' }, 403)
  }

  return new Response(JSON.stringify(data), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'public, max-age=30, stale-while-revalidate=60',
    },
  })
}
