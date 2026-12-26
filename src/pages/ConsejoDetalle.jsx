import { Link, useParams } from 'react-router-dom'
import { useContenido } from '../contenido'
import Icon from '../components/Icon'
import Seo, { schemaMigas } from '../components/Seo'
import { Boton, Foto, HuellasFlotantes, Ola, Reveal } from '../components/ui'
import { TarjetaServicio } from './Servicios'
import { TarjetaConsejo } from './Consejos'
import { Component as NoEncontrada } from './NoEncontrada'

const fechaLarga = (iso) => {
  const [a, m, d] = iso.split('-').map(Number)
  return new Date(a, m - 1, d).toLocaleDateString('es-PE', { day: 'numeric', month: 'long', year: 'numeric' })
}

export function Component() {
  const { slug } = useParams()
  const c = useContenido()
  const { clinica, waLink, tel } = c
  const consejos = c.consejos || []
  const g = consejos.find((x) => x.slug === slug)
  if (!g) return <NoEncontrada />
  const servicio = c.servicios.find((s) => s.slug === g.servicio)
  const i = consejos.indexOf(g)
  const otros = [1, 2, 3].map((k) => consejos[(i + k) % consejos.length]).filter((x) => x !== g)
  const url = `${c.sitio.url}/consejos/${g.slug}`

  return (
    <>
      <Seo
        tituloCompleto={g.seoTitulo || `${g.titulo} · ${clinica.nombre}`}
        descripcion={g.seoDescripcion || g.resumen}
        ruta={`/consejos/${g.slug}`}
        tipo="article"
        imagen={g.foto || undefined}
        schema={[
          schemaMigas(c, [
            { nombre: 'Consejos', ruta: '/consejos' },
            { nombre: g.titulo, ruta: `/consejos/${g.slug}` },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'Article',
            headline: g.titulo,
            description: g.resumen,
            ...(g.foto ? { image: c.sitio.url + g.foto } : {}),
            datePublished: g.fecha,
            dateModified: g.fecha,
            inLanguage: 'es-PE',
            mainEntityOfPage: url,
            author: { '@type': 'Organization', name: `${clinica.nombre}, clínica veterinaria en ${clinica.distrito}`, url: c.sitio.url },
            publisher: { '@id': `${c.sitio.url}/#clinica`, '@type': 'VeterinaryCare', name: clinica.nombre, logo: { '@type': 'ImageObject', url: `${c.sitio.url}/logo-icon.png?v=2` } },
          },
        ]}
      />
      <header className="cabecera">
        <HuellasFlotantes />
        <div className="contenedor cabecera-in">
          <span className="pastilla">Consejos</span>
          <h1 className="titulo-lg blanco guia-titulo">{g.titulo}</h1>
          <p className="cabecera-texto">{g.resumen}</p>
          <nav className="migas" aria-label="Migas de pan">
            <Link to="/">Inicio</Link> / <Link to="/consejos">Consejos</Link> / <span>{g.titulo}</span>
          </nav>
        </div>
        <Ola />
      </header>

      <section className="seccion crema">
        <article className="contenedor guia">
          {g.foto && (
            <Reveal className="guia-foto">
              <Foto src={g.foto} alt={g.titulo} icono="book" />
            </Reveal>
          )}
          <p className="guia-meta">
            Por el equipo veterinario de {clinica.nombre}, {clinica.distrito} · {fechaLarga(g.fecha)}
          </p>
          {servicio && (
            <div className="guia-aviso">
              <Icon name={servicio.icono} size={28} />
              <p>
                <b>¿Prefieres que lo veamos nosotros?</b> En {clinica.nombre} hacemos {servicio.nombre.toLowerCase()} en {clinica.distrito}, desde{' '}
                {c.precio(servicio.precio)}.
              </p>
              {servicio.slug === 'urgencias' ? (
                <a className="btn btn-rojo btn-chico" href={tel(clinica.telefonoUrgencias)}>
                  <span>Llamar</span>
                  <Icon name="phone" size={16} />
                </a>
              ) : (
                <Boton to={`/agendar?servicio=${encodeURIComponent(servicio.nombre)}`} icono="arrow" className="btn-chico">
                  Agendar
                </Boton>
              )}
            </div>
          )}
          {g.secciones.map((sec) => (
            <section key={sec.titulo} className="guia-seccion">
              <h2 className="titulo-md">{sec.titulo}</h2>
              {(sec.texto || '')
                .split(/\n+/)
                .filter(Boolean)
                .map((p, k) => (
                  <p key={k}>{p}</p>
                ))}
              {sec.lista?.length > 0 && (
                <ul className="guia-lista">
                  {sec.lista.map((x) => (
                    <li key={x}>
                      <Icon name="paw" size={16} /> {x}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}

          <aside className="guia-cta">
            <h2>¿Tienes dudas con tu mascota?</h2>
            <p>
              Escríbenos o ven a {clinica.nombre}, {clinica.direccion}, {clinica.distrito}. Urgencias las 24 horas.
            </p>
            <div className="guia-cta-btns">
              <Boton href={waLink(`Hola ${clinica.nombre}, leí la guía "${g.titulo}" y tengo una consulta.`)} icono="whatsapp">
                Escribir por WhatsApp
              </Boton>
              <a className="btn btn-secundario" href={tel(clinica.telefono)}>
                <span>{clinica.telefono}</span>
                <Icon name="phone" size={18} stroke={2.2} />
              </a>
            </div>
          </aside>

          {servicio && (
            <div className="guia-servicio">
              <h2 className="titulo-md">Servicio relacionado</h2>
              <TarjetaServicio s={servicio} titulo="h3" />
            </div>
          )}
        </article>
      </section>

      {otros.length > 0 && (
        <section className="seccion menta">
          <div className="contenedor">
            <h2 className="titulo-md centro">Más consejos</h2>
            <div className="consejos-grid">
              {otros.map((o) => (
                <TarjetaConsejo key={o.slug} g={o} titulo="h3" />
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  )
}
