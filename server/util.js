// Utilidades compartidas por las funciones de /functions (Cloudflare Pages Functions).
// Bindings: env.DB (D1), env.MEDIA (R2). Variables: ADMIN_EMAIL, ADMIN_SETUP_TOKEN, DEPLOY_HOOK_URL (opcional).

export const COOKIE = '__Host-vc_sesion'
const DURACION_SESION = 8 * 3600 // segundos
const ITERACIONES = 100000 // máximo que permite PBKDF2 en Cloudflare Workers

export const json = (datos, estado = 200, extra = {}) =>
  new Response(JSON.stringify(datos), {
    status: estado,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra },
  })

export const error = (mensaje, estado = 400) => json({ error: mensaje }, estado)

export const ahora = () => Math.floor(Date.now() / 1000)

const enc = new TextEncoder()
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)))
const b64url = (buf) => b64(buf).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

export const aleatorio = (n = 32) => b64url(crypto.getRandomValues(new Uint8Array(n)))

export async function sha256(texto) {
  return b64(await crypto.subtle.digest('SHA-256', enc.encode(texto)))
}

export async function hashClave(clave, sal) {
  const llave = await crypto.subtle.importKey('raw', enc.encode(clave), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(sal), iterations: ITERACIONES }, llave, 256)
  return b64(bits)
}

// Comparación en tiempo constante para no filtrar información por el tiempo de respuesta.
export function iguales(a, b) {
  const x = enc.encode(String(a))
  const y = enc.encode(String(b))
  let dif = x.length ^ y.length
  for (let i = 0; i < Math.max(x.length, y.length); i++) dif |= (x[i] || 0) ^ (y[i] || 0)
  return dif === 0
}

export function claveValida(clave) {
  return typeof clave === 'string' && clave.length >= 10 && clave.length <= 200 && /[a-zA-Z]/.test(clave) && /\d/.test(clave)
}

// Las peticiones que cambian algo deben venir de la misma página (protección CSRF, junto a SameSite=Strict).
export function mismoOrigen(request) {
  const origen = request.headers.get('origin')
  return origen && origen === new URL(request.url).origin
}

export const ip = (request) => request.headers.get('cf-connecting-ip') || 'local'

// Límite de intentos: `max` intentos por `ventana` segundos para una clave (IP, correo...).
export async function limitar(env, clave, max, ventana) {
  const t = ahora()
  const fila = await env.DB.prepare('SELECT n, hasta FROM intentos WHERE clave = ?').bind(clave).first()
  if (fila && fila.hasta > t) {
    if (fila.n >= max) return false
    await env.DB.prepare('UPDATE intentos SET n = n + 1 WHERE clave = ?').bind(clave).run()
  } else {
    await env.DB.prepare('INSERT OR REPLACE INTO intentos (clave, n, hasta) VALUES (?, 1, ?)')
      .bind(clave, t + ventana)
      .run()
  }
  return true
}

export const limpiarIntentos = (env, clave) => env.DB.prepare('DELETE FROM intentos WHERE clave = ?').bind(clave).run()

function leerCookie(request, nombre) {
  const c = request.headers.get('cookie') || ''
  for (const parte of c.split(/;\s*/)) {
    const i = parte.indexOf('=')
    if (i > 0 && parte.slice(0, i) === nombre) return parte.slice(i + 1)
  }
  return null
}

export async function crearSesion(env, usuarioId) {
  const token = aleatorio(32)
  await env.DB.prepare('DELETE FROM sesiones WHERE expira < ?').bind(ahora()).run()
  await env.DB.prepare('INSERT INTO sesiones (token_hash, usuario_id, expira) VALUES (?, ?, ?)')
    .bind(await sha256(token), usuarioId, ahora() + DURACION_SESION)
    .run()
  return `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${DURACION_SESION}`
}

export const cookieBorrada = `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`

// Devuelve el usuario de la sesión o null.
export async function usuarioActual(env, request) {
  const token = leerCookie(request, COOKIE)
  if (!token || token.length > 100) return null
  return env.DB.prepare('SELECT u.id, u.email FROM sesiones s JOIN usuarios u ON u.id = s.usuario_id WHERE s.token_hash = ? AND s.expira > ?')
    .bind(await sha256(token), ahora())
    .first()
}

// Para las rutas protegidas: exige sesión y, si cambia algo, mismo origen.
export async function exigirSesion(context) {
  const { env, request } = context
  if (request.method !== 'GET' && !mismoOrigen(request)) return { respuesta: error('Origen no permitido.', 403) }
  const usuario = await usuarioActual(env, request)
  if (!usuario) return { respuesta: error('Inicia sesión.', 401) }
  return { usuario }
}

export async function leerJson(request, max = 1_500_000) {
  const largo = Number(request.headers.get('content-length') || 0)
  if (largo > max) throw new Error('Demasiado grande.')
  const texto = await request.text()
  if (texto.length > max) throw new Error('Demasiado grande.')
  return JSON.parse(texto)
}
