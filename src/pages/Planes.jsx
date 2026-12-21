import { Link } from 'react-router-dom'
import { TIENDA_DEL_SISTEMA } from '../ajustes'
import Icon from '../components/Icon'
import Seo, { schemaMigas } from '../components/Seo'
import { Boton, CabeceraPagina, Reveal, Tilt } from '../components/ui'
import { useContenido } from '../contenido'

function textoBeneficio(b) {
  if (!b) return ''
  if (b.kind === 'included') {
    const qty = Number(b.quantity || 1)
    const cant = Number.isInteger(qty) ? qty : qty.toFixed(1)
    const per = b.period === 'month' ? 'al mes' : 'en la vigencia'
    return `${cant} × ${b.label} incluido (${per})`
  }
  if (b.method === 'fixed' && b.special_price != null) {
    return `${b.label}: precio especial S/ ${Number(b.special_price).toFixed(2)}`
  }
  return `${Number(b.discount_percent || 0)}% de descuento en ${b.label}`
}

export function Component() {
  const c = useContenido()
  const { planes, precio, clinica, packs, packsActivos, cargandoPacks, sedes, sedeSlug, sedeActiva, multiSede, cambiarSede, waLink } = c
  const t = c.paginas.planes
  const pronto = !!t.pronto

  if (TIENDA_DEL_SISTEMA) {
    return (
      <>
        <Seo titulo={t.seoTitulo} descripcion={t.seoDescripcion} ruta="/planes" schema={schemaMigas(c, [{ nombre: 'Planes y packs', ruta: '/planes' }])} />
        <CabeceraPagina
          etiqueta="Packs de salud"
          titulo="Planes y packs para tu mascota"
          texto={
            multiSede && sedeActiva
              ? `Elige la sede y adquiere el pack ideal para proteger a tu mascota (${sedeActiva.name}).`
              : 'Adquiere un pack anual o mensual para tu mascota y úsalo en consulta, vacunas y farmacia con tu DNI.'
          }
        />
        <section className="seccion crema">
          <div className="contenedor">
            {multiSede && (
              <div className="sedes-bar" role="group" aria-label="Elige tu sede">
                {sedes.map((s) => (
                  <button
                    key={s.slug}
                    type="button"
                    className={`sede-btn ${s.slug === sedeSlug ? 'on' : ''}`}
                    onClick={() => cambiarSede(s.slug)}
                  >
                    <strong>{s.name}</strong>
                    {s.address && <small>{s.address}</small>}
                  </button>
                ))}
              </div>
            )}

            {cargandoPacks ? (
              <p className="centro">Cargando packs disponibles...</p>
            ) : !packsActivos || packs.length === 0 ? (
              <div className="checkout-card" style={{ maxWidth: 640, margin: '0 auto', textAlign: 'center' }}>
                <h2>Packs no disponibles por el momento</h2>
                <p>
                  {multiSede && sedeActiva
                    ? `En ${sedeActiva.name} todavía no hay packs publicados en la página web.`
                    : 'Por el momento esta sede no tiene planes o packs activos para compra online.'}
                </p>
                <a className="btn btn-primario" href={waLink(`Hola ${clinica.nombre}, quiero consultar por sus planes o packs de salud.`)} target="_blank" rel="noopener noreferrer">
                  <span>Consultar por WhatsApp</span>
                  <Icon name="whatsapp" size={16} />
                </a>
              </div>
            ) : (
              <div className="planes">
                {packs.map((p, i) => {
                  const tieneDesc = Number(p.discount_percent || 0) > 0 && Number(p.regular_price) > Number(p.price)
                  const etiqueta = p.badge || (p.featured ? 'Recomendado' : '')
                  const periodo = p.payment === 'monthly' ? '/mes' : p.term_months === 12 ? '/año' : `/${p.term_months} meses`
                  return (
                    <Reveal key={p.id} delay={i * 80}>
                      <Tilt className={`plan ${p.featured ? 'plan-pop' : ''}`}>
                        {etiqueta && <span className="plan-etq">{etiqueta}</span>}
                        <span className="plan-club">
                          <Icon name="paw" size={18} /> {clinica.nombre}
                          {multiSede && sedeActiva ? ` · ${sedeActiva.name}` : ''}
                        </span>
                        <h2>{p.name}</h2>
                        {p.species_name && <p style={{ margin: '0 0 8px', fontSize: 13, opacity: 0.78 }}>Exclusivo: {p.species_name}</p>}
                        {tieneDesc && (
                          <div style={{ fontSize: 14, textDecoration: 'line-through', opacity: 0.65 }}>
                            {precio(p.regular_price)} ({p.discount_percent}% dto. web)
                          </div>
                        )}
                        <div className="plan-precio">
                          <b>{precio(p.price)}</b>
                          <span>{periodo}</span>
                        </div>
                        {p.description && <p style={{ margin: '0 0 12px', fontSize: 14, lineHeight: 1.5 }}>{p.description}</p>}
                        <ul className="lista-check">
                          {(p.benefits || []).map((b, idx) => (
                            <li key={`${p.id}-b-${idx}`}>
                              <Icon name="check" size={18} /> {textoBeneficio(b)}
                            </li>
                          ))}
                          {(!p.benefits || p.benefits.length === 0) && (
                            <li>
                              <Icon name="check" size={18} /> Cobertura por {p.term_months} {p.term_months === 1 ? 'mes' : 'meses'} en sede
                            </li>
                          )}
                        </ul>
                        <Link
                          to={`/checkout?pack=${encodeURIComponent(p.id)}`}
                          className={`btn ${p.featured ? 'btn-primario' : 'btn-secundario'} btn-ancho`}
                          style={{ position: 'relative', zIndex: 2, transform: 'translateZ(1px)' }}
                        >
                          <span>Comprar pack · {precio(p.price)}</span>
                          <Icon name="arrow" size={16} />
                        </Link>
                      </Tilt>
                    </Reveal>
                  )
                })}
              </div>
            )}
          </div>
        </section>
      </>
    )
  }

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
