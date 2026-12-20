import { error, exigirSesion, ip, json, leerJson, limitar, mismoOrigen } from '../../server/util.js'

// POST: el público registra un reclamo o queja. GET: el dueño los lista desde el panel.

const CAMPOS = {
  nombre: 100,
  documentoTipo: 30,
  documento: 12,
  domicilio: 160,
  telefono: 18,
  email: 120,
  apoderado: 100,
  bienTipo: 10,
  monto: 10,
  bien: 200,
  tipo: 10,
  detalle: 2000,
  pedido: 1000,
}

export async function onRequestPost({ env, request }) {
  if (!mismoOrigen(request)) return error('Origen no permitido.', 403)
  if (!(await limitar(env, `reclamo:${ip(request)}`, 5, 3600))) return error('Demasiados envíos. Inténtalo más tarde.', 429)
  let d
  try {
    d = await leerJson(request, 10000)
  } catch {
    return error('Datos inválidos.')
  }
  const r = {}
  for (const [k, max] of Object.entries(CAMPOS))
    r[k] = String(d[k] ?? '')
      .trim()
      .slice(0, max)
  r.menor = !!d.menor
  if (r.nombre.length < 3 || r.documento.length < 8 || r.domicilio.length < 5 || r.bien.length < 3 || r.detalle.length < 10 || r.pedido.length < 3)
    return error('Completa todos los campos obligatorios.')
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email)) return error('El correo no es válido.')
  if (!['Reclamo', 'Queja'].includes(r.tipo)) return error('Tipo inválido.')
  if (!d.acepto) return error('Debes aceptar la declaración.')

  const fecha = new Date().toISOString()
  const res = await env.DB.prepare('INSERT INTO reclamos (codigo, datos, creado) VALUES (?, ?, ?)').bind('', JSON.stringify(r), fecha).run()
  const id = res.meta.last_row_id
  const codigo = `${r.tipo === 'Queja' ? 'Q' : 'R'}-${fecha.slice(0, 4)}-${String(id).padStart(6, '0')}`
  await env.DB.prepare('UPDATE reclamos SET codigo = ? WHERE id = ?').bind(codigo, id).run()
  return json({ ok: true, codigo, fecha })
}

export async function onRequestGet(context) {
  const { respuesta } = await exigirSesion(context)
  if (respuesta) return respuesta
  const { results } = await context.env.DB.prepare(
    'SELECT id, codigo, datos, estado, respuesta, creado, respondido FROM reclamos ORDER BY id DESC LIMIT 300',
  ).all()
  return json({ reclamos: results.map((x) => ({ ...x, datos: JSON.parse(x.datos) })) })
}
