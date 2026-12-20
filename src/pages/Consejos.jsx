import { Link } from 'react-router-dom'
import { useContenido } from '../contenido'
import Icon from '../components/Icon'
import Seo, { schemaMigas } from '../components/Seo'
import { CabeceraPagina, Foto, Reveal, Tilt } from '../components/ui'

// Guías para dueños de mascotas: atraen búsquedas como "cómo bañar a mi perro" o "esterilizar perro en Jaén".
export function Component() {
  const c = useContenido()
  const t = c.paginas.consejos
  const consejos = c.consejos || []
  return (
    <>
      <Seo
        titulo={t.seoTitulo}
        descripcion={t.seoDescripcion}
        ruta="/consejos"
        schema={[
          schemaMigas(c, [{ nombre: 'Consejos', ruta: '/consejos' }]),
          {
            '@context': 'https://schema.org',
            '@type': 'ItemList',
            itemListElement: consejos.map((g, i) => ({ '@type': 'ListItem', position: i + 1, url: `${c.sitio.url}/consejos/${g.slug}`, name: g.titulo })),
          },
        ]}
      />
      <CabeceraPagina etiqueta={t.etiqueta} titulo={t.titulo} texto={t.texto} />
      <section className="seccion crema">
        <div className="contenedor">
          <div className="consejos-grid">
            {consejos.map((g, i) => (
              <Reveal key={g.slug} delay={(i % 3) * 80}>
                <TarjetaConsejo g={g} />
              </Reveal>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}

export function TarjetaConsejo({ g, titulo: Titulo = 'h2' }) {
  return (
    <Tilt as={Link} to={`/consejos/${g.slug}`} className="consejo-card">
      <div className="consejo-foto">
        <Foto src={g.foto} alt={g.titulo} icono="book" />
      </div>
      <div className="consejo-txt">
        <Titulo>{g.titulo}</Titulo>
        <p>{g.resumen}</p>
        <span className="consejo-leer">
          Leer guía <Icon name="arrow" size={16} />
        </span>
      </div>
    </Tilt>
  )
}
