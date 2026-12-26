import { Head } from 'vite-react-ssg'
import { useContenido } from '../contenido'

// Etiquetas para Google y redes. `tituloCompleto` reemplaza el título entero (sin " · VetCan").
export default function Seo({ titulo, tituloCompleto, descripcion, ruta = '/', schema, tipo = 'website', imagen }) {
  const { clinica, sitio } = useContenido()
  const SITE_URL = sitio.url
  const titleFull = tituloCompleto || (titulo ? `${titulo} · ${clinica.nombre}` : `${clinica.nombre} · ${clinica.lema} en ${clinica.distrito}`)
  const desc = descripcion || clinica.descripcion
  const url = SITE_URL + ruta
  const img = imagen ? SITE_URL + imagen : `${SITE_URL}/og.png?v=2`
  return (
    <Head>
      <title>{titleFull}</title>
      <meta name="description" content={desc} />
      <link rel="canonical" href={url} />
      <meta name="geo.region" content={`${clinica.pais}-CAJ`} />
      <meta name="geo.placename" content={`${clinica.distrito}, ${clinica.ciudad}`} />
      <meta property="og:type" content={tipo} />
      <meta property="og:site_name" content={clinica.nombre} />
      <meta property="og:title" content={titleFull} />
      <meta property="og:description" content={desc} />
      <meta property="og:url" content={url} />
      <meta property="og:image" content={img} />
      <meta property="og:locale" content="es_PE" />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={titleFull} />
      <meta name="twitter:description" content={desc} />
      <meta name="twitter:image" content={img} />
      {/* Escapar "<" evita que un texto con "</script>" cierre la etiqueta antes de tiempo. */}
      {schema && <script type="application/ld+json">{JSON.stringify(schema).replace(/</g, '\\u003c')}</script>}
    </Head>
  )
}

const DIAS = { Mo: 'Monday', Tu: 'Tuesday', We: 'Wednesday', Th: 'Thursday', Fr: 'Friday', Sa: 'Saturday', Su: 'Sunday' }
const ORDEN = Object.keys(DIAS)

// "Mo-Sa 08:00-20:00" → horario estructurado que entiende Google.
const horarioGoogle = (horario) =>
  horario
    .map((h) => h.schema)
    .filter(Boolean)
    .map((s) => {
      const [dias, horas] = s.split(' ')
      const [abre, cierra] = horas.split('-')
      const [a, b = a] = dias.split('-')
      return {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ORDEN.slice(ORDEN.indexOf(a), ORDEN.indexOf(b) + 1).map((d) => DIAS[d]),
        opens: abre,
        closes: cierra,
      }
    })

// Ficha de la clínica para Google: dirección, horario, mapa, zonas que atiende y servicios.
export const schemaClinica = ({ clinica, servicios = [], sitio: { url: SITE_URL } }) => ({
  '@context': 'https://schema.org',
  '@type': 'VeterinaryCare',
  '@id': `${SITE_URL}/#clinica`,
  name: clinica.nombre,
  alternateName: [`Clínica Veterinaria ${clinica.nombre}`, ...(clinica.otrosNombres || [])],
  description: clinica.descripcion,
  url: SITE_URL,
  logo: `${SITE_URL}/logo-icon.png?v=2`,
  image: `${SITE_URL}/og.png?v=2`,
  telephone: `+51 ${clinica.telefono}`.replace('+51 +51', '+51'),
  email: clinica.email,
  priceRange: servicios.length
    ? `S/ ${Math.min(...servicios.map((s) => s.precio))} - S/ ${Math.max(...servicios.map((s) => s.precio))}`
    : 'S/',
  currenciesAccepted: 'PEN',
  paymentAccepted: 'Efectivo, tarjeta, Yape, Plin',
  foundingDate: String(clinica.desde),
  address: {
    '@type': 'PostalAddress',
    streetAddress: clinica.direccion,
    addressLocality: clinica.distrito,
    addressRegion: clinica.ciudad,
    postalCode: clinica.codigoPostal,
    addressCountry: clinica.pais,
  },
  ...(clinica.geo?.lat && clinica.geo?.lng
    ? { geo: { '@type': 'GeoCoordinates', latitude: Number(clinica.geo.lat), longitude: Number(clinica.geo.lng) } }
    : {}),
  hasMap:
    clinica.google?.maps ||
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${clinica.nombre} ${clinica.direccion} ${clinica.distrito}`)}`,
  areaServed: (clinica.zonas || [clinica.distrito]).map((z) => ({ '@type': 'City', name: z })),
  openingHoursSpecification: horarioGoogle(clinica.horario),
  sameAs: [...clinica.redes.map((r) => r.url), ...(clinica.google?.maps ? [clinica.google.maps] : [])],
  ...(servicios.length
    ? {
        hasOfferCatalog: {
          '@type': 'OfferCatalog',
          name: 'Servicios veterinarios',
          itemListElement: servicios.map((s) => ({
            '@type': 'Offer',
            itemOffered: { '@type': 'Service', name: s.nombre, url: `${SITE_URL}/servicios/${s.slug}` },
            price: s.precio,
            priceCurrency: 'PEN',
          })),
        },
      }
    : {}),
})

export const schemaWeb = ({ clinica, pie, sitio: { url: SITE_URL } }) => ({
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: clinica.nombre,
  url: SITE_URL,
  inLanguage: 'es-PE',
  publisher: { '@id': `${SITE_URL}/#clinica` },
  ...(pie?.credito?.url ? { creator: { '@type': 'Person', name: pie.credito.nombre, url: pie.credito.url } } : {}),
})

export const schemaFaq = (preguntas) => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: preguntas.map((q) => ({
    '@type': 'Question',
    name: q.p,
    acceptedAnswer: { '@type': 'Answer', text: q.r },
  })),
})

export const schemaMigas = ({ sitio: { url: SITE_URL } }, items) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: [{ nombre: 'Inicio', ruta: '/' }, ...items].map((it, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name: it.nombre,
    item: SITE_URL + it.ruta,
  })),
})
