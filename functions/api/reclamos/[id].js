import { error, exigirSesion, json, leerJson } from '../../../server/util.js'

// El dueño registra la respuesta y marca el reclamo como atendido.
export async function onRequestPut(context) {
  const { env, request, params } = context
  const { respuesta } = await exigirSesion(context)
  if (respuesta) return respuesta
  let d
  try {
    d = await leerJson(request, 6000)
  } catch {
    return error('Datos inválidos.')
  }
  const estado = d.estado === 'atendido' ? 'atendido' : 'pendiente'
  const texto = String(d.respuesta || '').slice(0, 4000)
  const res = await env.DB.prepare('UPDATE reclamos SET estado = ?, respuesta = ?, respondido = ? WHERE id = ?')
    .bind(estado, texto, estado === 'atendido' ? new Date().toISOString() : null, Number(params.id))
    .run()
  if (!res.meta.changes) return error('No existe.', 404)
  return json({ ok: true })
}
