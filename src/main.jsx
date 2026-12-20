import { ViteReactSSG } from 'vite-react-ssg'
import '@fontsource-variable/fredoka'
import './styles.css'
import Layout from './components/Layout'
import ErrorRuta from './components/ErrorRuta'
import contenido from './contenido.json'
import { LIBRO_ACTIVO, OFERTAS_ACTIVO, PANEL_ACTIVO } from './ajustes'

export const routes = [
  {
    path: '/',
    element: <Layout />,
    errorElement: <ErrorRuta />,
    entry: 'src/components/Layout.jsx',
    children: [
      { index: true, lazy: () => import('./pages/Inicio') },
      { path: 'servicios', lazy: () => import('./pages/Servicios') },
      {
        path: 'servicios/:slug',
        lazy: () => import('./pages/ServicioDetalle'),
        getStaticPaths: () => contenido.servicios.map((s) => `servicios/${s.slug}`),
      },
      ...(OFERTAS_ACTIVO ? [{ path: 'ofertas', lazy: () => import('./pages/Ofertas') }] : []),
      { path: 'planes', lazy: () => import('./pages/Planes') },
      { path: 'tienda', lazy: () => import('./pages/Tienda') },
      { path: 'checkout', lazy: () => import('./pages/Checkout') },
      { path: 'pedido', lazy: () => import('./pages/Pedido') },
      { path: 'nosotros', lazy: () => import('./pages/Nosotros') },
      { path: 'agendar', lazy: () => import('./pages/Agendar') },
      { path: 'contacto', lazy: () => import('./pages/Contacto') },
      { path: 'consejos', lazy: () => import('./pages/Consejos') },
      {
        path: 'consejos/:slug',
        lazy: () => import('./pages/ConsejoDetalle'),
        getStaticPaths: () => (contenido.consejos || []).map((g) => `consejos/${g.slug}`),
      },
      { path: 'terminos', lazy: () => import('./pages/Legal').then((m) => ({ Component: m.Terminos })) },
      { path: 'privacidad', lazy: () => import('./pages/Legal').then((m) => ({ Component: m.Privacidad })) },
      ...(LIBRO_ACTIVO ? [{ path: 'libro-de-reclamaciones', lazy: () => import('./pages/LibroReclamaciones') }] : []),
      { path: '404', lazy: () => import('./pages/NoEncontrada') },
      { path: '*', lazy: () => import('./pages/NoEncontrada') },
    ],
  },
  // Panel de administración: fuera del diseño público, solo para el dueño. Se enciende en src/ajustes.js.
  ...(PANEL_ACTIVO ? [{ path: '/admin', lazy: () => import('./admin/Panel') }] : []),
]

export const createRoot = ViteReactSSG({ routes })
