import { useContenido } from '../contenido'
import Icon from '../components/Icon'
import Seo, { schemaClinica, schemaMigas } from '../components/Seo'
import { Boton, CabeceraPagina, Reveal, Tilt } from '../components/ui'
import { Preguntas } from './Servicios'

// El panel guarda la dirección del mapa como texto o como enlace de Google Maps; la CSP solo permite Google.
const urlMapa = (m) =>
  /^https:\/\/(www\.)?google\.com\/maps/.test(m) ? m : `https://www.google.com/maps?q=${encodeURIComponent(m)}&output=embed`

export function Component() {
  const c = useContenido()
  const { clinica, waLink, tel, mensajes, pie } = c
  const t = c.paginas.contacto
  return (
    <>
      <Seo
        titulo={t.seoTitulo}
        descripcion={t.seoDescripcion}
        ruta="/contacto"
        schema={[schemaClinica(c), schemaMigas(c, [{ nombre: 'Contacto', ruta: '/contacto' }])]}
      />
      <CabeceraPagina etiqueta={t.etiqueta} titulo={t.titulo} texto={`${clinica.direccion}, ${clinica.distrito}, ${clinica.ciudad}`} />
      <section className="seccion crema">
        <div className="contenedor contacto">
          <div className="contacto-cards">
            <Reveal>
              <Tilt as="a" href={tel(clinica.telefono)} className="contacto-card">
                <Icon name="phone" size={30} />
                <b>Llámanos</b>
                <span>{clinica.telefono}</span>
              </Tilt>
            </Reveal>
            <Reveal delay={80}>
              <Tilt as="a" href={waLink(mensajes.consulta)} target="_blank" rel="noopener noreferrer" className="contacto-card">
                <Icon name="whatsapp" size={30} />
                <b>WhatsApp</b>
                <span>{t.whatsappTexto}</span>
              </Tilt>
            </Reveal>
            <Reveal delay={160}>
              <Tilt as="a" href={`mailto:${clinica.email}`} className="contacto-card">
                <Icon name="mail" size={30} />
                <b>Correo</b>
                <span>{clinica.email}</span>
              </Tilt>
            </Reveal>
            <Reveal delay={240}>
              <Tilt as="a" href={tel(clinica.telefonoUrgencias)} className="contacto-card contacto-urg">
                <Icon name="siren" size={30} />
                <b>Urgencias 24 h</b>
                <span>{clinica.telefonoUrgencias}</span>
              </Tilt>
            </Reveal>
          </div>
          {/* Conexión anticipada a Google Maps para que el mapa aparezca lo antes posible. */}
          <link rel="preconnect" href="https://www.google.com" />
          <link rel="preconnect" href="https://maps.gstatic.com" crossOrigin="" />
          <Reveal className="mapa-wrap">
            <div className="mapa-marco">
              {/* Se ve al instante mientras Google Maps carga encima. */}
              <div className="mapa-espera" aria-hidden="true">
                <Icon name="pin" size={40} />
                <b>{clinica.direccion}</b>
                <span>
                  {clinica.distrito}, {clinica.ciudad}
                </span>
                <small>Cargando mapa…</small>
              </div>
              <iframe
                title={`Mapa de ${clinica.nombre}`}
                src={urlMapa(clinica.mapa)}
                loading="eager"
                referrerPolicy="no-referrer-when-downgrade"
                sandbox="allow-scripts allow-same-origin allow-popups"
              />
            </div>
            <div className="mapa-info">
              <h2>Horario</h2>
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
              <Boton to="/agendar" icono="arrow" className="btn-ancho">
                Agendar cita
              </Boton>
            </div>
          </Reveal>
        </div>
      </section>
      <Preguntas />
    </>
  )
}
