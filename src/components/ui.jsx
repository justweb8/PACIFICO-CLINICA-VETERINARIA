import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from './Icon'

// Aparece suavemente al entrar en pantalla.
export function Reveal({ as: Tag = 'div', className = '', delay = 0, children, ...rest }) {
  const ref = useRef()
  const [visto, setVisto] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || !('IntersectionObserver' in window)) return setVisto(true)
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setVisto(true)
          io.disconnect()
        }
      },
      { rootMargin: '0px 0px -10% 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return (
    <Tag
      ref={ref}
      className={`reveal ${visto ? 'is-in' : ''} ${className}`}
      style={{ '--d': `${delay}ms` }}
      {...rest}
    >
      {children}
    </Tag>
  )
}

// Tarjeta que se inclina en 3D siguiendo al cursor.
export function Tilt({ as: Tag = 'div', className = '', children, max = 10, ...rest }) {
  const ref = useRef()
  const mover = (e) => {
    if (e.pointerType !== 'mouse') return
    const r = ref.current.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width - 0.5
    const y = (e.clientY - r.top) / r.height - 0.5
    ref.current.style.setProperty('--rx', `${-y * max}deg`)
    ref.current.style.setProperty('--ry', `${x * max}deg`)
    ref.current.style.setProperty('--gx', `${(x + 0.5) * 100}%`)
    ref.current.style.setProperty('--gy', `${(y + 0.5) * 100}%`)
  }
  const salir = () => {
    ref.current.style.setProperty('--rx', '0deg')
    ref.current.style.setProperty('--ry', '0deg')
  }
  return (
    <Tag ref={ref} className={`tilt ${className}`} onPointerMove={mover} onPointerLeave={salir} {...rest}>
      {children}
    </Tag>
  )
}

// Foto real si existe en /public/img; si no, un marcador con ícono para reemplazar.
export function Foto({ src, alt, icono = 'paw', className = '', etiqueta }) {
  const [falla, setFalla] = useState(false)
  const ref = useRef()
  useEffect(() => {
    const img = ref.current
    if (img && img.complete && img.naturalWidth === 0) setFalla(true)
  }, [])
  if (falla || !src)
    return (
      <div className={`foto foto-vacia ${className}`} role="img" aria-label={alt}>
        <Icon name={icono} size={44} stroke={1.4} />
        <span>{etiqueta || 'Foto pendiente'}</span>
      </div>
    )
  return (
    <img
      ref={ref}
      className={`foto ${className}`}
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => setFalla(true)}
    />
  )
}

// Ola que separa secciones, como en la referencia.
export function Ola({ color = 'var(--crema)', arriba = false }) {
  return (
    <svg className={`ola ${arriba ? 'ola-arriba' : ''}`} viewBox="0 0 1440 80" preserveAspectRatio="none" aria-hidden="true">
      <path
        fill={color}
        d="M0 40c120-30 240-30 360 0s240 30 360 0 240-30 360 0 240 30 360 0v40H0z"
      />
    </svg>
  )
}

// Huellitas flotantes en CSS para las cabeceras de subpáginas.
export function HuellasFlotantes({ cantidad = 9, className = '' }) {
  return (
    <div className={`huellas-css ${className}`} aria-hidden="true">
      {Array.from({ length: cantidad }, (_, i) => (
        <span key={i} style={{ '--i': i, left: `${(i * 37) % 100}%`, '--s': `${0.8 + ((i * 13) % 7) / 8}` }}>
          <svg viewBox="0 0 24 24" width="52" height="52" fill="currentColor">
            <ellipse cx="12" cy="15.5" rx="4.6" ry="3.8" />
            <ellipse cx="6" cy="10" rx="1.7" ry="2.2" />
            <ellipse cx="9.6" cy="6.2" rx="1.8" ry="2.4" />
            <ellipse cx="14.4" cy="6.2" rx="1.8" ry="2.4" />
            <ellipse cx="18" cy="10" rx="1.7" ry="2.2" />
          </svg>
        </span>
      ))}
    </div>
  )
}

export function CabeceraPagina({ etiqueta, titulo, texto, children }) {
  return (
    <header className="cabecera">
      <HuellasFlotantes />
      <div className="contenedor cabecera-in">
        {etiqueta && <span className="pastilla">{etiqueta}</span>}
        <h1 className="titulo-xl">{titulo}</h1>
        {texto && <p className="cabecera-texto">{texto}</p>}
        {children}
      </div>
      <Ola />
    </header>
  )
}

export function Boton({ to, href, children, variante = 'primario', icono, className = '', ...rest }) {
  const cls = `btn btn-${variante} ${className}`
  const contenido = (
    <>
      <span>{children}</span>
      {icono && <Icon name={icono} size={18} stroke={2.2} />}
    </>
  )
  if (to)
    return (
      <Link to={to} className={cls} {...rest}>
        {contenido}
      </Link>
    )
  if (href)
    return (
      <a href={href} className={cls} target="_blank" rel="noopener noreferrer" {...rest}>
        {contenido}
      </a>
    )
  return (
    <button className={cls} {...rest}>
      {contenido}
    </button>
  )
}

// Cuenta regresiva hasta el final del día `fin` (AAAA-MM-DD, se edita en el panel).
// Sin fecha, cuenta hasta la medianoche; si la fecha ya pasó, no se muestra.
// Con `ciclo` (horas) se repite sin fin: los tramos se cuentan desde una hora fija, así el tiempo
// sigue corriendo aunque se recargue la página y todos los clientes ven el mismo.
export function CuentaRegresiva({ fin, ciclo }) {
  const [resto, setResto] = useState(null)
  useEffect(() => {
    const tick = () => {
      const ahora = new Date()
      let meta
      if (ciclo > 0) {
        const largo = ciclo * 3.6e6
        meta = new Date(ahora.getTime() + largo - (ahora.getTime() % largo))
      } else if (fin) {
        const [a, m, d] = fin.split('-').map(Number)
        meta = new Date(a, m - 1, d + 1)
      } else {
        meta = new Date(ahora)
        meta.setHours(24, 0, 0, 0)
      }
      setResto(meta - ahora)
    }
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [fin, ciclo])
  if (resto != null && resto <= 0) return null
  const p = (n) => String(n).padStart(2, '0')
  const dias = resto == null ? 0 : Math.floor(resto / 8.64e7)
  const h = resto == null ? '--' : p(Math.floor((resto % 8.64e7) / 3.6e6))
  const m = resto == null ? '--' : p(Math.floor((resto % 3.6e6) / 6e4))
  const s = resto == null ? '--' : p(Math.floor((resto % 6e4) / 1000))
  return (
    <div className="cuenta" aria-label="Tiempo restante de las ofertas">
      <span className="cuenta-lbl">Termina en</span>
      {[
        ...(dias > 0 ? [[dias, dias === 1 ? 'día' : 'días']] : []),
        [h, 'h'],
        [m, 'min'],
        [s, 's'],
      ].map(([v, u]) => (
        <span key={u} className="cuenta-caja">
          <b>{v}</b>
          <small>{u}</small>
        </span>
      ))}
    </div>
  )
}

// Número que cuenta hacia arriba al aparecer.
export function Contador({ valor, sufijo = '' }) {
  const ref = useRef()
  const [n, setN] = useState(valor)
  useEffect(() => {
    const el = ref.current
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    setN(0)
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      io.disconnect()
      const t0 = performance.now()
      const paso = (t) => {
        const k = Math.min(1, (t - t0) / 1200)
        setN(Math.round(valor * (1 - Math.pow(1 - k, 3))))
        if (k < 1) requestAnimationFrame(paso)
      }
      requestAnimationFrame(paso)
    })
    io.observe(el)
    return () => io.disconnect()
  }, [valor])
  return (
    <span ref={ref}>
      {n}
      {sufijo}
    </span>
  )
}

// Ofertas que siguen vigentes: las que tienen fecha de vencimiento pasada se ocultan solas.
// La fecha se toma en el navegador (hora de Perú), así el HTML ya publicado se corrige al abrirse.
export function useOfertasVigentes(ofertas) {
  const [hoy, setHoy] = useState('')
  useEffect(() => {
    const d = new Date()
    setHoy(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`)
  }, [])
  return hoy ? ofertas.filter((o) => !o.vence || o.vence >= hoy) : ofertas
}
