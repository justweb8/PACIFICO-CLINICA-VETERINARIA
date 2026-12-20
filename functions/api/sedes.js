import { TIENDA_CODIGO, TIENDA_DEL_SISTEMA } from '../../src/ajustes.js'
import { error, json } from '../../server/util.js'
import { listBranches } from './tienda/_koravet.js'

// GET /api/sedes: devuelve las sedes activas de la clínica en KoraVet (si tiene >= 2, la web habilita selector de sede).
export async function onRequestGet({ env }) {
  if (!TIENDA_DEL_SISTEMA || !TIENDA_CODIGO) {
    return json({ multiBranch: false, defaultSlug: '', branches: [] })
  }
  try {
    const data = await listBranches(env)
    const branches = Array.isArray(data?.branches) ? data.branches : []
    return new Response(
      JSON.stringify({
        clinicName: data?.clinic_name || '',
        multiBranch: Boolean(data?.multi_branch && branches.length > 1),
        defaultSlug: TIENDA_CODIGO,
        branches,
      }),
      {
        headers: {
          'content-type': 'application/json; charset=utf-8',
          'cache-control': 'public, max-age=30, stale-while-revalidate=60',
        },
      },
    )
  } catch (e) {
    return error(e.message || 'No pudimos consultar las sedes.', 502)
  }
}
