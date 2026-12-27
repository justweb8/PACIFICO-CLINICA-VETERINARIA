import { Link } from 'react-router-dom'
import { useContenido } from '../contenido'
import Icon from '../components/Icon'
import Seo, { schemaFaq, schemaMigas } from '../components/Seo'
import { Boton, CabeceraPagina, Foto, Reveal, Tilt } from '../components/ui'

export function Component() {
  const c = useContenido()
  const p = c.paginas.servicios
  return (
    <>
      <Seo titulo={p.seoTitulo} descripcion={p.seoDescripcion} ruta="/servicios" schema={[schemaMigas(c, [{ nombre: 'Servicios', ruta: '/servicios' }]), schemaFaq(c.preguntas)]} />
      <CabeceraPagina etiqueta={p.etiqueta} titulo={p.titulo} texto={p.texto} />
      <section className="seccion crema">
        <div className="contenedor">
          <div className="serv-grid">
            {c.servicios.map((s, i) => (
              <Reveal key={s.slug} delay={(i % 4) * 70}>
                <TarjetaServicio s={s} />
              </Reveal>
            ))}
          </div>
        </div>
      </section>
      <Preguntas />
    </>
  )
}

// Tarjeta con foto; lleva a la página del servicio con todos los detalles.
export function TarjetaServicio({ s, titulo: Titulo = 'h2' }) {
  const { precio } = useContenido()
  return (
    <Tilt as={Link} to={`/servicios/${s.slug}`} className="serv-card">
      <div className="serv-foto">
        <Foto src={s.foto} alt={s.nombre} icono={s.icono} />
      </div>
      <div className="serv-cuerpo">
        <span className="serv-ico">
          <Icon name={s.icono} size={28} />
        </span>
        <Titulo>{s.nombre}</Titulo>
        <p>{s.corto}</p>
        <span className="serv-pie">
          <span>{s.precioFijo ? `Precio ${precio(s.precio)}` : `desde ${precio(s.precio)}`}</span>
          <span className="serv-ver">
            Ver detalles <Icon name="arrow" size={18} />
          </span>
        </span>
      </div>
    </Tilt>
  )
}

export function Preguntas() {
  const { preguntas, paginas } = useContenido()
  const t = paginas.preguntas
  return (
    <section className="seccion menta" aria-labelledby="t-faq">
      <div className="contenedor faq">
        <Reveal className="centro">
          <span className="sobretitulo">{t.sobretitulo}</span>
          <h2 id="t-faq" className="titulo-lg">
            {t.titulo}
          </h2>
        </Reveal>
        {preguntas.map((q) => (
          <details key={q.p} className="faq-item">
            <summary>
              {q.p}
              <Icon name="plus" size={20} />
            </summary>
            <p>{q.r}</p>
          </details>
        ))}
        <div className="centro">
          <Boton to="/contacto" variante="secundario" icono="arrow">
            {t.boton}
          </Boton>
        </div>
      </div>
    </section>
  )
}
