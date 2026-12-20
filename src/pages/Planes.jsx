import { useContenido } from '../contenido'
import Icon from '../components/Icon'
import Seo, { schemaMigas } from '../components/Seo'
import { Boton, CabeceraPagina, Reveal, Tilt } from '../components/ui'

export function Component() {
  const c = useContenido()
  const { planes, precio, clinica } = c
  const t = c.paginas.planes
  // Mientras los planes no estén disponibles, se muestran con la marca "Muy pronto" y sin botón para unirse.
  const pronto = !!t.pronto
  return (
    <>
      <Seo titulo={t.seoTitulo} descripcion={t.seoDescripcion} ruta="/planes" schema={schemaMigas(c, [{ nombre: 'Planes de salud', ruta: '/planes' }])} />
      <CabeceraPagina etiqueta={t.etiqueta} titulo={t.titulo} texto={t.texto} />
      <section className="seccion crema">
        <div className="contenedor">
          <div className="planes">
            {planes.map((p, i) => (
              <Reveal key={p.nombre} delay={i * 100}>
                <Tilt className={`plan ${p.popular ? 'plan-pop' : ''} ${pronto ? 'plan-pronto' : ''}`}>
                  {pronto && (
                    <span className="plan-marca" aria-hidden="true">
                      <span>Muy pronto</span>
                    </span>
                  )}
                  {p.popular && <span className="plan-etq">Más popular</span>}
                  <span className="plan-club">
                    <Icon name="paw" size={18} /> {clinica.nombre} Club
                  </span>
                  <h2>{p.nombre}</h2>
                  <div className="plan-precio">
                    <b>{precio(p.precio)}</b>
                    <span>/mes</span>
                  </div>
                  <ul className="lista-check">
                    {p.items.map((x) => (
                      <li key={x}>
                        <Icon name="check" size={18} /> {x}
                      </li>
                    ))}
                  </ul>
                  {pronto ? (
                    <span className="btn btn-ancho btn-pronto">
                      <Icon name="clock" size={18} /> Muy pronto
                    </span>
                  ) : (
                    <Boton to={`/agendar?servicio=${encodeURIComponent('Plan ' + p.nombre)}`} variante={p.popular ? 'primario' : 'secundario'} className="btn-ancho">
                      Unirme al plan
                    </Boton>
                  )}
                </Tilt>
              </Reveal>
            ))}
          </div>
          <p className="nota centro">{t.nota}</p>
        </div>
      </section>
    </>
  )
}
