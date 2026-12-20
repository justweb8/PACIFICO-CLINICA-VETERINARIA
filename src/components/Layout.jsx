import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router-dom'
import { ContenidoProvider, useContenido } from '../contenido'
import Icon from './Icon'
import { CarritoProvider, PanelCarrito, useCarrito } from './Carrito'
import RastroHuellas from './RastroHuellas'
import { LIBRO_ACTIVO, OFERTAS_ACTIVO, TIENDA_DEL_SISTEMA } from '../ajustes'

// Al abrir la página de cero (no con "atrás"/"adelante" ni recargar), siempre se empieza arriba:
// React Router guardaba la posición de la visita anterior y la restauraba al volver a entrar.
if (typeof window !== 'undefined') {
  try {
    if (performance.getEntriesByType('navigation')[0]?.type === 'navigate') sessionStorage.removeItem('react-router-scroll-positions')
  } catch {
    /* almacenamiento no disponible */
  }
}

const enlaces = [
  ['/servicios', 'Servicios'],
  ...(OFERTAS_ACTIVO ? [['/ofertas', 'Ofertas']] : []),
  ['/planes', 'Planes'],
  ['/tienda', 'Tienda'],
  ['/nosotros', 'Nosotros'],
  ['/consejos', 'Consejos'],
  ['/contacto', 'Contacto'],
]

function Navegacion() {
  const [menu, setMenu] = useState(false)
  const [scroll, setScroll] = useState(false)
  const { cantidad, setAbierto } = useCarrito()
  const { pathname } = useLocation()
  const { clinica, tel } = useContenido()

  useEffect(() => setMenu(false), [pathname])
  useEffect(() => {
    const f = () => setScroll(window.scrollY > 20)
    f()
    window.addEventListener('scroll', f, { passive: true })
    return () => window.removeEventListener('scroll', f)
  }, [])
  useEffect(() => {
    document.body.style.overflow = menu ? 'hidden' : ''
  }, [menu])

  return (
    <header className={`nav ${scroll ? 'nav-scroll' : ''}`}>
      <div className="nav-in">
        <Link to="/" className="logo" aria-label={`${clinica.nombre}, ir al inicio`}>
          {/* fetchPriority="low" evita que React 19 inyecte un <link rel="preload"> dentro del root y rompa la hidratación. */}
          <img src={clinica.logoIcono} alt="" width="44" height="44" fetchPriority="low" />
          <span>
            {clinica.nombre}
            <small>{clinica.lema}</small>
          </span>
        </Link>
        <nav className={`enlaces ${menu ? 'on' : ''}`} aria-label="Principal">
          {enlaces.map(([to, txt]) => (
            <NavLink key={to} to={to}>
              {txt}
            </NavLink>
          ))}
          <Link to="/agendar" className="btn btn-primario enlaces-cta">
            <span>Agendar cita</span>
          </Link>
        </nav>
        <div className="nav-der">
          <a className="pastilla-urgencias" href={tel(clinica.telefonoUrgencias)}>
            <span className="latido" aria-hidden="true" />
            Urgencias 24 h
          </a>
          <button className="icono-btn carrito-btn" onClick={() => setAbierto(true)} aria-label={`Abrir carrito, ${cantidad} productos`}>
            <Icon name="cart" />
            {cantidad > 0 && <span className="globo">{cantidad}</span>}
          </button>
          <button
            className="icono-btn hamburguesa"
            onClick={() => setMenu(!menu)}
            aria-label={menu ? 'Cerrar menú' : 'Abrir menú'}
            aria-expanded={menu}
          >
            <Icon name={menu ? 'x' : 'menu'} />
          </button>
        </div>
      </div>
    </header>
  )
}

function Pie() {
  const { clinica, pie, mensajes, tel, waLink } = useContenido()
  const anio = 2026
  return (
    <footer className="pie">
      <div className="contenedor pie-grid">
        <div>
          <img src={clinica.logoTexto} alt={`${clinica.nombre} ${clinica.lema}`} className="pie-logo" width="220" height="165" loading="lazy" />
          <p className="pie-desc">{clinica.descripcion}</p>
          <div className="redes">
            {clinica.redes.map(({ red, url }) => (
              <a key={red} href={url} target="_blank" rel="noopener noreferrer" aria-label={`${clinica.nombre} en ${red}`}>
                <Icon name={red} />
              </a>
            ))}
          </div>
        </div>
        <div>
          <h2>Visítanos</h2>
          <p>
            <Icon name="pin" size={18} /> {clinica.direccion}, {clinica.distrito}, {clinica.ciudad}
          </p>
          <ul className="horario">
            {clinica.horario.map((h) => (
              <li key={h.dias}>
                <span>{h.dias}</span>
                <b>{h.horas}</b>
              </li>
            ))}
            <li className="horario-24">
              <span>Urgencias</span>
              <b>{pie.urgencias}</b>
            </li>
          </ul>
        </div>
        <div>
          <h2>Contacto</h2>
          {/* En celular se ven como 3 botones en fila (Llamar · WhatsApp · Correo). */}
          <div className="pie-contacto">
            <a href={tel(clinica.telefono)} aria-label={`Llamar al ${clinica.telefono}`}>
              <Icon name="phone" size={18} /> <span className="pie-largo">{clinica.telefono}</span>
              <span className="pie-corto">Llamar</span>
            </a>
            <a href={waLink(mensajes.consulta)} target="_blank" rel="noopener noreferrer">
              <Icon name="whatsapp" size={18} /> <span>WhatsApp</span>
            </a>
            <a href={`mailto:${clinica.email}`} aria-label={`Escribir a ${clinica.email}`}>
              <Icon name="mail" size={18} /> <span className="pie-largo">{clinica.email}</span>
              <span className="pie-corto">Correo</span>
            </a>
          </div>
          <h2 className="pie-h2b pie-paginas">Páginas</h2>
          <ul className="pie-links pie-paginas">
            {enlaces.map(([to, txt]) => (
              <li key={to}>
                <Link to={to}>{txt}</Link>
              </li>
            ))}
            <li>
              <Link to="/agendar">Agendar cita</Link>
            </li>
            {TIENDA_DEL_SISTEMA && (
              <li>
                <Link to="/pedido">Sigue tu pedido</Link>
              </li>
            )}
          </ul>
        </div>
      </div>
      <div className="contenedor pie-legal">
        <span>
          © {anio} {clinica.nombre} · {clinica.lema}
        </span>
        <nav className="pie-legal-links" aria-label="Legal">
          <Link to="/terminos">Términos y condiciones</Link>
          <Link to="/privacidad">Privacidad</Link>
          {LIBRO_ACTIVO && (
            <Link to="/libro-de-reclamaciones" className="pie-libro">
              <Icon name="book" size={18} /> Libro de Reclamaciones
            </Link>
          )}
        </nav>
        {pie.credito?.url ? (
          <span className="pie-credito">
            {pie.credito.texto}{' '}
            <a href={pie.credito.url} target="_blank" rel="noopener">
              {pie.credito.nombre}
            </a>
          </span>
        ) : (
          pie.firma && <span>{pie.firma}</span>
        )}
      </div>
    </footer>
  )
}

export default function Layout() {
  return (
    <ContenidoProvider>
      <Sitio />
    </ContenidoProvider>
  )
}

function Sitio() {
  const { mensajes, waLink } = useContenido()
  return (
    <CarritoProvider>
      <a href="#contenido" className="saltar">
        Saltar al contenido
      </a>
      <Navegacion />
      <main id="contenido">
        <Outlet />
      </main>
      <Pie />
      <PanelCarrito />
      <a className="wa-flotante" href={waLink(mensajes.cita)} target="_blank" rel="noopener noreferrer" aria-label="Escríbenos por WhatsApp">
        <Icon name="whatsapp" size={28} />
      </a>
      <RastroHuellas />
      <ScrollRestoration />
    </CarritoProvider>
  )
}
