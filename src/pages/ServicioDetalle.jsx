import { Link, useParams } from 'react-router-dom'
import { useContenido } from '../contenido'
import Icon from '../components/Icon'
import Seo, { schemaMigas } from '../components/Seo'
import { Boton, CabeceraPagina, Foto, Reveal, Tilt } from '../components/ui'
import { TarjetaServicio } from './Servicios'
import { Component as NoEncontrada } from './NoEncontrada'

export function Component() {
  const { slug } = useParams()
  const c = useContenido()
  const { clinica, precio, servicios, tel } = c
  const s = servicios.find((x) => x.slug === slug)
  if (!s) return <NoEncontrada />
  const i = servicios.indexOf(s)
  const otros = [1, 2, 3].map((k) => servicios[(i + k) % servicios.length])
  const guias = (c.consejos || []).filter((g) => g.servicio === s.slug)

  return (
    <>
      <Seo
        titulo={s.seoTitulo || `${s.nombre} en ${clinica.distrito}`}
        descripcion={s.seoDescripcion || `${s.nombre} en ${clinica.nombre}, ${clinica.distrito}: ${s.corto} ${s.precioFijo ? 'Precio' : 'Desde'} ${precio(s.precio)}.`}
        ruta={`/servicios/${s.slug}`}
        imagen={s.foto || undefined}
        schema={[
          schemaMigas(c, [
            { nombre: 'Servicios', ruta: '/servicios' },
            { nombre: s.nombre, ruta: `/servicios/${s.slug}` },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'Service',
            name: s.nombre,
            description: s.descripcion,
            serviceType: s.nombre,
            ...(s.foto ? { image: c.sitio.url + s.foto } : {}),
            provider: { '@id': `${c.sitio.url}/#clinica`, '@type': 'VeterinaryCare', name: clinica.nombre, url: c.sitio.url },
            areaServed: (clinica.zonas || [clinica.distrito]).map((z) => ({ '@type': 'City', name: z })),
            offers: { '@type': 'Offer', price: s.precio, priceCurrency: 'PEN' },
          },
          {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: (s.faq || []).map((q) => ({
              '@type': 'Question',
              name: q.p,
              acceptedAnswer: { '@type': 'Answer', text: q.r },
            })),
          },
        ]}
      />
      <CabeceraPagina etiqueta="Servicio" titulo={s.nombre} texto={s.corto}>
        <nav className="migas" aria-label="Migas de pan">
          <Link to="/">Inicio</Link> / <Link to="/servicios">Servicios</Link> / <span>{s.nombre}</span>
        </nav>
      </CabeceraPagina>
      <section className="seccion crema">
        <div className="contenedor detalle">
          <div>
            <Reveal className="detalle-foto">
              <Foto src={s.foto} alt={`${s.nombre} en ${clinica.nombre}`} icono={s.icono} />
              <span className="detalle-ico">
                <Icon name={s.icono} size={40} stroke={1.6} />
              </span>
            </Reveal>
            <Reveal>
              <p className="detalle-texto">{s.descripcion}</p>
              <div className="detalle-datos">
                {s.duracion && (
                  <div>
                    <Icon name="clock" size={22} />
                    <span>
                      <small>Duración</small>
                      {s.duracion}
                    </span>
                  </div>
                )}
                {s.frecuencia && (
                  <div>
                    <Icon name="heart" size={22} />
                    <span>
                      <small>Cada cuánto</small>
                      {s.frecuencia}
                    </span>
                  </div>
                )}
              </div>
            </Reveal>
            {s.ideal?.length > 0 && (
              <Reveal className="detalle-bloque">
                <h2 className="titulo-md">Ideal para</h2>
                <ul className="detalle-ideal">
                  {s.ideal.map((x) => (
                    <li key={x}>
                      <Icon name="paw" size={18} /> {x}
                    </li>
                  ))}
                </ul>
              </Reveal>
            )}
            {s.pasos?.length > 0 && (
              <Reveal className="detalle-bloque">
                <h2 className="titulo-md">Cómo es la atención</h2>
                <ol className="detalle-pasos">
                  {s.pasos.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ol>
              </Reveal>
            )}
            {s.incluye?.length > 0 && (
              <Reveal className="detalle-bloque">
                <h2 className="titulo-md">Qué incluye</h2>
                <ul className="lista-check">
                  {s.incluye.map((x) => (
                    <li key={x}>
                      <Icon name="check" size={18} /> {x}
                    </li>
                  ))}
                </ul>
              </Reveal>
            )}
            {s.antes?.length > 0 && (
              <Reveal className="detalle-bloque detalle-antes">
                <h2 className="titulo-md">Antes de venir</h2>
                <ul>
                  {s.antes.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              </Reveal>
            )}
            {s.faq?.length > 0 && (
              <Reveal className="detalle-bloque">
                <h2 className="titulo-md">Preguntas frecuentes</h2>
                {s.faq.map((q) => (
                  <details key={q.p} className="faq-item">
                    <summary>
                      {q.p}
                      <Icon name="plus" size={20} />
                    </summary>
                    <p>{q.r}</p>
                  </details>
                ))}
              </Reveal>
            )}
            <Reveal className="detalle-bloque detalle-donde">
              <h2 className="titulo-md">
                {s.nombre} en {clinica.distrito}
              </h2>
              <p>
                Te atendemos en {clinica.nombre}, {clinica.direccion}, {clinica.distrito} ({clinica.ciudad}). Agenda por WhatsApp o llama al{' '}
                <a href={tel(clinica.telefono)}>{clinica.telefono}</a>. Para urgencias atendemos las 24 horas.
              </p>
              {guias.length > 0 && (
                <ul className="detalle-guias">
                  {guias.map((g) => (
                    <li key={g.slug}>
                      <Icon name="book" size={18} /> <Link to={`/consejos/${g.slug}`}>{g.titulo}</Link>
                    </li>
                  ))}
                </ul>
              )}
            </Reveal>
          </div>
          <Reveal delay={120}>
            <Tilt className="precio-card">
              <span>{s.precioFijo ? 'Precio' : 'desde'}</span>
              <b>{precio(s.precio)}</b>
              <ul className="precio-datos">
                {s.duracion && (
                  <li>
                    <Icon name="clock" size={18} /> {s.duracion}
                  </li>
                )}
                <li>
                  <Icon name="check" size={18} /> {s.incluye.length} cosas incluidas
                </li>
              </ul>
              <p>{s.precioFijo ? 'Precio fijo del servicio.' : 'El precio final depende del peso y la condición de tu mascota. Te lo confirmamos antes de empezar.'}</p>
              {/* Una urgencia no se agenda: se llama. */}
              {s.slug === 'urgencias' ? (
                <>
                  <a className="btn btn-rojo btn-ancho" href={tel(clinica.telefonoUrgencias)}>
                    <span>Llamar ahora</span>
                    <Icon name="phone" size={18} />
                  </a>
                  <Boton href={c.waLink(`Hola ${clinica.nombre}, tengo una urgencia con mi mascota.`)} variante="secundario" icono="whatsapp" className="btn-ancho">
                    Escribir por WhatsApp
                  </Boton>
                </>
              ) : (
                <Boton to={`/agendar?servicio=${encodeURIComponent(s.nombre)}`} icono="arrow" className="btn-ancho">
                  Agendar {s.nombre.toLowerCase()}
                </Boton>
              )}
            </Tilt>
          </Reveal>
        </div>
      </section>
      <section className="seccion menta">
        <div className="contenedor">
          <h2 className="titulo-md centro">Otros servicios</h2>
          <div className="serv-grid serv-grid-3">
            {otros.map((o) => (
              <TarjetaServicio key={o.slug} s={o} titulo="h3" />
            ))}
          </div>
        </div>
      </section>
    </>
  )
}
