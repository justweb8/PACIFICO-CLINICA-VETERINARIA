import { SISTEMA_CLAVE, SISTEMA_URL, TIENDA_CODIGO, TIENDA_DEL_SISTEMA } from '../../src/ajustes.js'
import { json } from '../../server/util.js'
import { resolveSlug } from './tienda/_koravet.js'

// GET /api/catalogo: lee los productos marcados para la web en KoraVet usando el secreto SISTEMA_CLAVE_WEB.
export async function onRequestGet({ request, env }) {
  if (!TIENDA_DEL_SISTEMA || !TIENDA_CODIGO) {
    return json({ items: [], source: 'static' })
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

  const r = await fetch(`${SISTEMA_URL}/rest/v1/rpc/web_catalog`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      apikey: SISTEMA_CLAVE,
      authorization: `Bearer ${SISTEMA_CLAVE}`,
    },
    body: JSON.stringify({ p_slug: slug, p_token: clave }),
  })
  if (!r.ok) {
    return json({ error: 'No pudimos consultar el catálogo en KoraVet.' }, 502)
  }
  const data = await r.json()
  if (!data || !Array.isArray(data.items)) {
    return json({ error: 'Sin acceso al catálogo de esta clínica.' }, 403)
  }

  const items = data.items.map((it) => {
    const discount = Number(it.discount_percent || 0)
    const regularPrice = Number(it.regular_price ?? it.price ?? 0)
    const finalPrice = Number(it.price ?? regularPrice)
    const stockQty = it.stock_qty == null ? null : Math.max(0, Math.floor(Number(it.stock_qty) || 0))
    return {
      ...it,
      price: finalPrice,
      regular_price: regularPrice,
      discount_percent: discount,
      stock_qty: stockQty,
      photoUrl: it.photo ? `${SISTEMA_URL}/storage/v1/object/public/web/${it.photo}` : null,
    }
  })

  return new Response(JSON.stringify({ items, updated_at: data.updated_at }), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'public, max-age=30, stale-while-revalidate=60',
    },
  })
}
