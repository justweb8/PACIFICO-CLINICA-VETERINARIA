import { useEffect, useRef, useState } from 'react'

// Perro con pelo que se mueve con el aire de una secadora y que parpadea.
// Efecto propio en WebGL puro: una sola imagen, un campo de viento pequeño en la CPU
// y un shader que desplaza el pelo en "mechones". Sin librerías, barato incluso en móviles.

// Margen alrededor del perro para que el pelo pueda salirse de la silueta al soplar.
const PAD = 0.07
// Color del pelo alrededor de los ojos (para el párpado).
const PIEL = [0.86, 0.66, 0.44]
// La foto, el tamaño, los ojos (x, y, radio x, radio y; 0..1 desde arriba a la izquierda)
// y la altura del cuello (la secadora solo seca de ahí hacia abajo) vienen del panel.
const GW = 40

const VERT = `
attribute vec2 p;
varying vec2 vUv;
void main() {
  vUv = vec2(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5);
  gl_Position = vec4(p, 0.0, 1.0);
}`

const FRAG = `
precision mediump float;
varying vec2 vUv;
uniform sampler2D uImg;
uniform sampler2D uViento;
uniform sampler2D uBorde;
uniform float uT;
uniform float uParpadeo;
uniform vec4 uOjoI;
uniform vec4 uOjoD;
uniform vec3 uCara;
uniform vec3 uPiel;
uniform float uPad;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ruido(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
vec4 muestra(vec2 uvLienzo) {
  vec2 uv = (uvLienzo - uPad) / (1.0 - 2.0 * uPad);
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return vec4(0.0);
  return texture2D(uImg, uv);
}
float m2Brillo(vec2 uv, vec2 v, float f) {
  if (f < 0.003) return 0.3;
  vec2 dir = v / f;
  return ruido(vec2(dot(uv, vec2(-dir.y, dir.x)) * 380.0, dot(uv, dir) * 20.0 - uT * 4.0));
}
vec2 aImagen(vec2 uvLienzo) { return (uvLienzo - uPad) / (1.0 - 2.0 * uPad); }

// Párpado: tapa el ojo desde arriba con pelo de la frente, con un borde oscuro.
// Solo cambia el color, nunca la transparencia, para que al cerrar los ojos no se vea el fondo.
vec4 parpado(vec4 col, vec2 uvImg, vec4 ojo, vec2 uvLienzo) {
  vec2 e = (uvImg - ojo.xy) / ojo.zw;
  float d = length(e);
  if (d > 1.25 || uParpadeo < 0.01 || col.a < 0.01) return col;
  float borde = -1.15 + 2.3 * uParpadeo;
  float tapa = smoothstep(borde + 0.12, borde - 0.06, e.y) * smoothstep(1.25, 1.0, d);
  vec2 uvFrente = uvLienzo + vec2(0.0, -ojo.w * (1.0 - 2.0 * uPad) * (1.8 + 0.4 * e.y));
  vec4 pelo = muestra(uvFrente);
  // Si la muestra de la frente cae fuera de la cabeza, se usa el color del pelaje.
  vec3 piel = mix(uPiel, pelo.rgb / max(pelo.a, 0.001), smoothstep(0.6, 0.95, pelo.a)) * 0.92;
  vec3 rgb = mix(col.rgb, piel * col.a, tapa);
  float linea = smoothstep(0.14, 0.0, abs(e.y - borde)) * smoothstep(1.1, 0.8, d) * step(0.15, uParpadeo);
  rgb = mix(rgb, vec3(0.3, 0.18, 0.1) * col.a, linea * 0.6);
  return vec4(rgb, col.a);
}

void main() {
  vec2 v = texture2D(uViento, vUv).xy * 2.0 - 1.0;
  float fuerza = length(v);
  vec2 uvImg = aImagen(vUv);

  // Solo se mueve el pelo del contorno; el cuerpo y la cara apenas brillan, así el perro no se deforma.
  float cara = smoothstep(uCara.z * 0.55, uCara.z, length((uvImg - uCara.xy) * vec2(1.0, 1.4)));
  float borde = texture2D(uBorde, vUv).r;
  float pelaje = mix(0.1, 1.0, borde) * mix(0.35, 1.0, cara);

  vec2 off = vec2(0.0);
  if (fuerza > 0.003) {
    vec2 dir = v / fuerza;
    vec2 perp = vec2(-dir.y, dir.x);
    // Mechones: ruido estirado a lo largo del viento.
    float m = ruido(vec2(dot(vUv, perp) * 220.0, dot(vUv, dir) * 14.0 - uT * 3.0));
    float m2 = ruido(vec2(dot(vUv, perp) * 600.0, dot(vUv, dir) * 30.0));
    float onda = sin(uT * 22.0 + m * 9.0) * 0.35 + 0.65;
    float amt = fuerza * (0.25 + 0.9 * m + 0.35 * m2) * onda * 0.022 * pelaje;
    off = -dir * amt + perp * (m2 - 0.5) * fuerza * 0.006 * pelaje;
  }
  // Respiración suave del pecho.
  off.y += sin(uT * 1.7) * 0.0018 * smoothstep(0.25, 0.6, uvImg.y);

  vec4 col = muestra(vUv + off);
  // Brillo de mechones al pasar el aire, en todo el pelaje.
  col.rgb *= 1.0 + 0.12 * fuerza * (m2Brillo(vUv, v, fuerza) - 0.3);
  col = parpado(col, uvImg, uOjoI, vUv);
  col = parpado(col, uvImg, uOjoD, vUv);
  gl_FragColor = col;
}`

// Máscara del contorno: alfa de la foto, borroso, con pico en la silueta.
const MW = 72
function mascaraBorde(img, pad, MH) {
  const c = document.createElement('canvas')
  c.width = MW
  c.height = MH
  const x = c.getContext('2d', { willReadFrequently: true })
  x.drawImage(img, pad * MW, pad * MH, (1 - 2 * pad) * MW, (1 - 2 * pad) * MH)
  const d = x.getImageData(0, 0, MW, MH).data
  let a = new Float32Array(MW * MH)
  for (let n = 0; n < a.length; n++) a[n] = d[n * 4 + 3] / 255
  const R = 3
  const desenfocar = (src, dx, dy) => {
    const out = new Float32Array(src.length)
    for (let j = 0; j < MH; j++)
      for (let i = 0; i < MW; i++) {
        let s = 0
        let k = 0
        for (let r = -R; r <= R; r++) {
          const ii = i + r * dx
          const jj = j + r * dy
          if (ii < 0 || jj < 0 || ii >= MW || jj >= MH) continue
          s += src[jj * MW + ii]
          k++
        }
        out[j * MW + i] = s / k
      }
    return out
  }
  for (let p = 0; p < 2; p++) a = desenfocar(desenfocar(a, 1, 0), 0, 1)
  const m = new Uint8Array(MW * MH)
  for (let n = 0; n < m.length; n++) m[n] = Math.min(255, a[n] * (1 - a[n]) * 4 * 1.4 * 255)
  return m
}

function compilar(gl, tipo, src) {
  const s = gl.createShader(tipo)
  gl.shaderSource(s, src)
  gl.compileShader(s)
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s))
  return s
}

// Secadora con los colores de VetCan. La boquilla está en (10, 42) del viewBox y sopla hacia la izquierda.
function SecadoraSVG() {
  return (
    <svg viewBox="0 0 160 124" width="150" height="116" aria-hidden="true">
      <defs>
        <linearGradient id="sec-cuerpo" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#02a6a7" />
          <stop offset="0.45" stopColor="#016d6e" />
          <stop offset="1" stopColor="#293030" />
        </linearGradient>
        <linearGradient id="sec-mango" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#3b4242" />
          <stop offset="0.5" stopColor="#4f5858" />
          <stop offset="1" stopColor="#293030" />
        </linearGradient>
        <linearGradient id="sec-boca" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7cd8d9" />
          <stop offset="1" stopColor="#02a6a7" />
        </linearGradient>
      </defs>
      <g className="aire">
        <path d="M8 42 q-12 -5 -24 0 t-24 0 t-24 0 t-24 0" />
        <path d="M8 34 q-12 -7 -24 -6 t-24 -6 t-26 -8" />
        <path d="M8 50 q-12 7 -24 6 t-24 6 t-26 8" />
        <path d="M8 38 q-14 -3 -28 -2 t-30 -3" />
        <path d="M8 46 q-14 3 -28 2 t-30 3" />
      </g>
      <path d="M86 60 l12 52 a7 7 0 0 0 7 5 h9 a6 6 0 0 0 6 -7 l-10 -50z" fill="url(#sec-mango)" />
      <rect x="99" y="72" width="9" height="16" rx="4" transform="rotate(-13 103 80)" fill="#02a6a7" />
      <path d="M30 24 L92 14 a28 28 0 0 1 0 56 L30 60z" fill="url(#sec-cuerpo)" />
      <rect x="8" y="26" width="26" height="32" rx="6" fill="url(#sec-boca)" />
      <rect x="8" y="26" width="5" height="32" rx="2.5" fill="#e3f7f7" />
      <rect x="31" y="22" width="5" height="40" rx="2.5" fill="#02a6a7" />
      <circle cx="106" cy="42" r="17" fill="#e3f7f7" />
      <circle cx="106" cy="42" r="17" fill="none" stroke="#02a6a7" strokeWidth="3" />
      <g className="aspas">
        <path d="M106 42 l0 -12 a12 12 0 0 1 9 4z M106 42 l12 0 a12 12 0 0 1 -4 9z M106 42 l0 12 a12 12 0 0 1 -9 -4z M106 42 l-12 0 a12 12 0 0 1 4 -9z" fill="#293030" opacity="0.75" />
      </g>
      <circle cx="106" cy="42" r="3.5" fill="#293030" />
      <path d="M40 22 L90 15" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.35" />
      <path d="M116 116 q10 6 4 14" fill="none" stroke="#293030" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

export default function MascotaPelo({ contenedor, mascota: m }) {
  const caja = useRef()
  const lienzo = useRef()
  const secadora = useRef()
  const [listo, setListo] = useState(false)
  const [tactil, setTactil] = useState(false)

  useEffect(() => {
    const cv = lienzo.current
    const box = caja.current
    const zona = contenedor?.current || box
    if (!cv || !box) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' })
    if (!gl) return

    const ASPECTO = m.ancho / m.alto
    const GH = Math.round(GW / ASPECTO)
    const MH = Math.round(MW / ASPECTO)
    // Sin parpadeo, los ojos quedan fuera de la imagen y el shader no los toca.
    const OJO_I = m.parpadeo ? m.ojoIzq : [-1, -1, 0.01, 0.01]
    const OJO_D = m.parpadeo ? m.ojoDer : [-1, -1, 0.01, 0.01]
    // Centro de la cara (se mueve menos para que siga reconociéndose): entre los ojos, un poco más abajo.
    const CARA = [(m.ojoIzq[0] + m.ojoDer[0]) / 2, (m.ojoIzq[1] + m.ojoDer[1]) / 2 + 0.03, 0.17]
    const CUELLO = [m.cuello - 0.04, m.cuello + 0.04]

    const fino = window.matchMedia('(pointer: fine)').matches
    setTactil(!fino)
    const modesto = (navigator.hardwareConcurrency || 4) < 4 || (navigator.deviceMemory && navigator.deviceMemory < 4)
    const dprMax = fino ? 2 : modesto ? 1 : 1.5

    let prog
    try {
      prog = gl.createProgram()
      gl.attachShader(prog, compilar(gl, gl.VERTEX_SHADER, VERT))
      gl.attachShader(prog, compilar(gl, gl.FRAGMENT_SHADER, FRAG))
      gl.linkProgram(prog)
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog))
    } catch (e) {
      console.warn('MascotaPelo:', e.message)
      return
    }
    gl.useProgram(prog)
    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    const loc = gl.getAttribLocation(prog, 'p')
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
    const U = (n) => gl.getUniformLocation(prog, n)
    const pad = PAD
    const enLienzo = (o) => [pad + o[0] * (1 - 2 * pad), pad + o[1] * (1 - 2 * pad), o[2], o[3]]
    gl.uniform4fv(U('uOjoI'), OJO_I)
    gl.uniform4fv(U('uOjoD'), OJO_D)
    gl.uniform3fv(U('uCara'), CARA)
    gl.uniform3fv(U('uPiel'), PIEL)
    gl.uniform1f(U('uPad'), pad)
    gl.uniform1i(U('uImg'), 0)
    gl.uniform1i(U('uViento'), 1)
    gl.uniform1i(U('uBorde'), 2)
    const uT = U('uT')
    const uParpadeo = U('uParpadeo')

    const texImg = gl.createTexture()
    const texViento = gl.createTexture()
    const texBorde = gl.createTexture()
    const prepTex = (t) => {
      gl.bindTexture(gl.TEXTURE_2D, t)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    }
    gl.activeTexture(gl.TEXTURE2)
    prepTex(texBorde)
    gl.activeTexture(gl.TEXTURE1)
    prepTex(texViento)
    gl.activeTexture(gl.TEXTURE0)
    prepTex(texImg)

    // Campo de viento (vx, vy) en una grilla chica.
    const vx = new Float32Array(GW * GH)
    const vy = new Float32Array(GW * GH)
    const bytes = new Uint8Array(GW * GH * 4)
    const ojoI = enLienzo(OJO_I)
    const ojoD = enLienzo(OJO_D)

    // Peso por fila: 0 en la cabeza, 1 del cuello hacia abajo.
    const cuerpo = new Float32Array(GH)
    for (let j = 0; j < GH; j++) {
      const y = ((j + 0.5) / GH - pad) / (1 - 2 * pad)
      const k = Math.min(1, Math.max(0, (y - CUELLO[0]) / (CUELLO[1] - CUELLO[0])))
      cuerpo[j] = k * k * (3 - 2 * k)
    }
    const soplar = (u, v, dx, dy, fuerza, radio) => {
      const r2 = radio * radio
      for (let j = 0; j < GH; j++) {
        const gy = (j + 0.5) / GH
        for (let i = 0; i < GW; i++) {
          const gx = (i + 0.5) / GW
          const ddx = gx - u
          const ddy = (gy - v) / ASPECTO
          const d2 = ddx * ddx + ddy * ddy
          if (d2 > r2 * 4) continue
          const k = Math.exp(-d2 / r2) * fuerza * cuerpo[j]
          const n = j * GW + i
          vx[n] += dx * k
          vy[n] += dy * k
        }
      }
    }

    let ancho = 0
    let alto = 0
    const medir = () => {
      const r = cv.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, dprMax)
      ancho = r.width
      alto = r.height
      cv.width = Math.max(1, Math.round(r.width * dpr))
      cv.height = Math.max(1, Math.round(r.height * dpr))
      gl.viewport(0, 0, cv.width, cv.height)
    }
    const ro = new ResizeObserver(medir)
    ro.observe(cv)
    medir()

    // Puntero → secadora. En táctil, el dedo arrastrado es el aire.
    const p = { x: -1, y: -1, px: -1, py: -1, dentro: false, activo: false }
    const mover = (e) => {
      const r = cv.getBoundingClientRect()
      p.x = (e.clientX - r.left) / r.width
      p.y = (e.clientY - r.top) / r.height
      p.dentro = true
      p.activo = fino || e.buttons > 0 || e.pointerType === 'touch'
      ultimoUso = performance.now() / 1000
      if (fino && secadora.current) {
        // La boquilla queda en el puntero y siempre apunta hacia el perro.
        const br = box.getBoundingClientRect()
        const s = secadora.current
        s.style.transform = `translate3d(${e.clientX - br.left}px, ${e.clientY - br.top}px, 0)`
        s.dataset.lado = p.x < 0.5 ? 'izq' : 'der'
        s.style.opacity = '1'
      }
    }
    const salir = () => {
      ultimoUso = performance.now() / 1000
      p.dentro = false
      p.activo = false
      p.px = -1
      if (secadora.current) secadora.current.style.opacity = '0'
    }
    const soltar = () => !fino && salir()
    // Demostración: si nadie toca al perro, la secadora lo recorre sola de los hombros hacia abajo.
    let ultimoUso = -10
    const demo = (t) => {
      const ciclo = 9
      const k = ((t - 1.2) % ciclo) / 3.6
      if (t < 1.2 || k > 1) return null
      const demoLado = Math.floor((t - 1.2) / ciclo) % 2 ? -1 : 1
      const y = 0.34 + 0.44 * k
      const x = 0.5 + demoLado * (0.4 - 0.08 * Math.sin(k * Math.PI)) + 0.03 * Math.sin(t * 5)
      return { x, y, alfa: Math.min(1, Math.min(k, 1 - k) * 8) }
    }
    zona.addEventListener('pointermove', mover, { passive: true })
    zona.addEventListener('pointerdown', mover, { passive: true })
    zona.addEventListener('pointerleave', salir)
    zona.addEventListener('pointerup', soltar)

    // Parpadeo: cada 2.5–5 s, a veces doble. Si le soplan en la cara, entrecierra los ojos.
    let proximo = 1.5
    let inicioP = -1
    let doble = false
    const curvaParpadeo = (t) => {
      if (inicioP < 0) return 0
      const k = (t - inicioP) / 0.2
      if (k >= 1) {
        if (doble) {
          doble = false
          inicioP = t + 0.08
        } else inicioP = -1
        return 0
      }
      return k < 0 ? 0 : Math.sin(k * Math.PI)
    }

    let visible = true
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting))
    io.observe(cv)

    let raf = 0
    let t0 = performance.now()
    let tPrev = t0
    let acumulado = 0
    const paso = modesto ? 1 / 30 : 0
    let lista = false

    const img = new Image()
    img.decoding = 'async'
    img.src = window.innerWidth < 700 && m.fotoMovil ? m.fotoMovil : m.foto
    img.onload = () => {
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, texImg)
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img)
      gl.activeTexture(gl.TEXTURE2)
      gl.bindTexture(gl.TEXTURE_2D, texBorde)
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, MW, MH, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, mascaraBorde(img, pad, MH))
      lista = true
      raf = requestAnimationFrame(frame)
    }

    function frame(ahora) {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.05, (ahora - tPrev) / 1000)
      tPrev = ahora
      if (!visible || document.hidden || !lista) return
      if (paso) {
        acumulado += dt
        if (acumulado < paso) return
        acumulado = 0
      }
      const t = (ahora - t0) / 1000

      // Soplido de la secadora: el aire sale hacia el perro desde la boquilla.
      if (p.dentro && p.activo) {
        let dx
        let dy
        if (fino) {
          dx = p.x < 0.5 ? 1 : -1
          dy = 0.15 * Math.sin(t * 9)
          const boquilla = 0.06
          soplar(p.x + dx * boquilla, p.y, dx, dy, 0.32, 0.14)
        } else if (p.px >= 0) {
          dx = (p.x - p.px) * 40
          dy = (p.y - p.py) * 40
          const mag = Math.hypot(dx, dy)
          if (mag > 0.01) soplar(p.x, p.y, dx / Math.max(1, mag), dy / Math.max(1, mag), Math.min(0.7, mag * 0.6), 0.13)
        }
        p.px = p.x
        p.py = p.y
      } else if (secadora.current && performance.now() / 1000 - ultimoUso > 4) {
        const d = demo(t)
        const s = secadora.current
        if (d) {
          const dx = d.x < 0.5 ? 1 : -1
          soplar(d.x + dx * 0.06, d.y, dx, 0.15 * Math.sin(t * 9), 0.3, 0.14)
          const br = box.getBoundingClientRect()
          // De coordenadas del lienzo (116.28 % de la caja) a píxeles de la caja.
          const bx = (d.x * 1.1628 - 0.0814) * br.width
          const by = (d.y * 1.1628 - 0.0814) * br.height
          s.style.transform = `translate3d(${bx}px, ${by}px, 0)`
          s.dataset.lado = d.x < 0.5 ? 'izq' : 'der'
          s.style.opacity = String(d.alfa)
          s.dataset.demo = '1'
        } else if (s.dataset.demo) {
          s.style.opacity = '0'
          delete s.dataset.demo
        }
      }
      // Brisa muy suave cuando nadie sopla, para que el pelo nunca esté del todo quieto.
      soplar(0.5 + Math.sin(t * 0.4) * 0.3, 0.55, Math.sin(t * 0.7), 0.2, 0.012, 0.35)

      // Decaimiento y difusión del viento.
      const caida = Math.pow(0.08, dt)
      for (let n = 0; n < vx.length; n++) {
        vx[n] *= caida
        vy[n] *= caida
      }
      let enCara = 0
      for (let j = 0; j < GH; j++) {
        for (let i = 0; i < GW; i++) {
          const n = j * GW + i
          const a = vx[n]
          const b = vy[n]
          const mag = Math.min(1, Math.hypot(a, b))
          const s = mag > 0 ? mag / Math.hypot(a, b) : 0
          bytes[n * 4] = (a * s * 0.5 + 0.5) * 255
          bytes[n * 4 + 1] = (b * s * 0.5 + 0.5) * 255
          bytes[n * 4 + 2] = 0
          bytes[n * 4 + 3] = 255
          const gx = (i + 0.5) / GW
          const gy = (j + 0.5) / GH
          if (Math.abs(gx - (ojoI[0] + ojoD[0]) / 2) < 0.12 && Math.abs(gy - ojoI[1]) < 0.06) enCara = Math.max(enCara, mag)
        }
      }
      gl.activeTexture(gl.TEXTURE1)
      gl.bindTexture(gl.TEXTURE_2D, texViento)
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, GW, GH, 0, gl.RGBA, gl.UNSIGNED_BYTE, bytes)

      if (t > proximo && inicioP < 0) {
        inicioP = t
        doble = Math.random() < 0.25
        proximo = t + 2.5 + Math.random() * 2.5
      }
      const entrecerrar = Math.min(0.55, enCara * 1.4)
      gl.uniform1f(uParpadeo, Math.max(curvaParpadeo(t), entrecerrar))
      gl.uniform1f(uT, t)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      if (!box.classList.contains('mascota-vivo')) {
        box.classList.add('mascota-vivo')
        setListo(true)
      }
    }

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      zona.removeEventListener('pointermove', mover)
      zona.removeEventListener('pointerdown', mover)
      zona.removeEventListener('pointerleave', salir)
      zona.removeEventListener('pointerup', soltar)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
    // Se vuelve a montar (key) cuando cambia la configuración del panel.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contenedor])

  return (
    <div className="mascota" ref={caja} style={{ aspectRatio: `${m.ancho} / ${m.alto}` }}>
      <div className="mascota-piso" aria-hidden="true" />
      <div className="mascota-sombra" aria-hidden="true" />
      <picture>
        {m.fotoMovil && <source media="(max-width: 700px)" srcSet={m.fotoMovil} />}
        <img
          className="mascota-img"
          src={m.foto}
          alt={m.alt}
          width={m.ancho}
          height={m.alto}
          decoding="async"
          fetchPriority="high"
          draggable="false"
        />
      </picture>
      <canvas className="mascota-lienzo" ref={lienzo} aria-hidden="true" />
      <div className="secadora" ref={secadora} aria-hidden="true">
        <SecadoraSVG />
      </div>
      {listo && (
        <span className="mascota-pista" aria-hidden="true">
          {tactil ? m.pistaMovil : m.pista}
        </span>
      )}
    </div>
  )
}
