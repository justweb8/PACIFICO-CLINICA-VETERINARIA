import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ClientOnly } from 'vite-react-ssg'
import { useContenido } from '../contenido'
import Icon from '../components/Icon'
import Seo, { schemaClinica, schemaWeb } from '../components/Seo'
import { Boton, Contador, CuentaRegresiva, Foto, HuellasFlotantes, Ola, Reveal, Tilt, useOfertasVigentes } from '../components/ui'
import MascotaPelo from '../components/MascotaPelo'
import { OFERTAS_ACTIVO } from '../ajustes'

const Hero3D = lazy(() => import('../components/Hero3D'))

// Reseñas en carrusel: flechas, puntos, deslizar con el dedo y avance solo cada 5 s
// (se pausa al pasar el mouse o tocarlo, y no se mueve si el usuario pidió menos animaciones).
function CarruselResenas({ resenas }) {
  const ref = useRef()
  const [actual, setActual] = useState(0)
  const paso = () => {
    const el = ref.current
    const a = el?.children[0]
    const b = el?.children[1]
    return a ? (b ? b.offsetLeft - a.offsetLeft : a.offsetWidth) : 1
  }
  const ir = (n) => ref.current?.scrollTo({ left: n * paso(), behavior: 'smooth' })
  const mover = (d) => {
    const el = ref.current
    if (!el) return
    const fin = el.scrollLeft >= el.scrollWidth - el.clientWidth - 4
    if (d > 0 && fin) ir(0)
    else if (d < 0 && el.scrollLeft <= 4) ir(resenas.length - 1)
    else el.scrollBy({ left: d * paso(), behavior: 'smooth' })
  }

  useEffect(() => {
    const el = ref.current
    if (!el) return
    let pausa = false
    const parar = () => (pausa = true)
    const seguir = () => (pausa = false)
    const alMover = () => setActual(Math.round(el.scrollLeft / paso()))
    el.addEventListener('pointerenter', parar)
    el.addEventListener('pointerleave', seguir)
    el.addEventListener('touchstart', parar, { passive: true })
    el.addEventListener('scroll', alMover, { passive: true })
    const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const id = quieto ? null : setInterval(() => !pausa && !document.hidden && mover(1), 5000)
    return () => {
      clearInterval(id)
      el.removeEventListener('pointerenter', parar)
      el.removeEventListener('pointerleave', seguir)
      el.removeEventListener('touchstart', parar)
      el.removeEventListener('scroll', alMover)
    }
  }, [resenas.length])

  return (
    <div className="carrusel" aria-roledescription="carrusel" aria-label="Reseñas de clientes">
      <button className="carrusel-flecha carrusel-ant" onClick={() => mover(-1)} aria-label="Reseña anterior">
        <Icon name="back" size={20} />
      </button>
      <div className="carrusel-pista" ref={ref}>
        {resenas.map((r, i) => (
          <figure className="resena" key={r.autor + i} aria-label={`Reseña ${i + 1} de ${resenas.length}`}>
            <div className="estrellas" aria-label={`${r.estrellas} de 5 estrellas`}>
              {Array.from({ length: 5 }, (_, k) => (
                <Icon key={k} name="star" size={18} className={k < r.estrellas ? '' : 'estrella-off'} />
              ))}
            </div>
            <blockquote>“{r.texto}”</blockquote>
            <figcaption>
              <span className="resena-inicial" aria-hidden="true">
                {r.autor.trim().charAt(0)}
              </span>
              <span>
                <b>{r.autor}</b>
                {r.mascota && <small> con {r.mascota}</small>}
              </span>
            </figcaption>
          </figure>
        ))}
      </div>
      <button className="carrusel-flecha carrusel-sig" onClick={() => mover(1)} aria-label="Reseña siguiente">
        <Icon name="arrow" size={20} />
      </button>
      <div className="carrusel-puntos">
        {resenas.map((r, i) => (
          <button key={i} className={i === actual ? 'on' : ''} onClick={() => ir(i)} aria-label={`Ver reseña ${i + 1}`} />
        ))}
      </div>
    </div>
  )
}

// WebGL solo en computadoras con ratón y hardware decente; móviles y equipos modestos usan huellitas CSS.
function equipoPotente() {
  const n = navigator
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  if (n.connection && n.connection.saveData) return false
  if (!window.matchMedia('(pointer: fine) and (min-width: 900px)').matches) return false
  if ((n.hardwareConcurrency || 4) < 4) return false
  if (n.deviceMemory && n.deviceMemory < 4) return false
  return true
}

export function Component() {
  const hero = useRef()
  const c = useContenido()
  const { inicio: t, fundador, cifras, mision, vision, valores, servicios, resenas, precio } = c
  const destacadas = useOfertasVigentes(c.ofertas).filter((o) => o.destacada)
  // Antes de hidratar no se sabe el equipo: se decide en el cliente, sin bloquear la primera pintura.
  const [modo3d, setModo3d] = useState(null)

  useEffect(() => {
    if (!equipoPotente()) return setModo3d('css')
    // Las huellitas 3D se cargan cuando el navegador queda libre, después de mostrar la página.
    const ric = window.requestIdleCallback || ((f) => setTimeout(f, 1200))
    const id = ric(() => setModo3d('webgl'), { timeout: 2500 })
    return () => (window.cancelIdleCallback || clearTimeout)(id)
  }, [])

  return (
    <>
      <Seo ruta="/" tituloCompleto={t.seoTitulo} descripcion={t.seoDescripcion} schema={[schemaClinica(c), schemaWeb(c)]} />

      <section className="hero" ref={hero}>
        {modo3d === 'css' && <HuellasFlotantes cantidad={8} className="huellas-hero" />}
        {modo3d === 'webgl' && (
          <ClientOnly>
            {() => (
              <Suspense fallback={null}>
                <Hero3D contenedor={hero} />
              </Suspense>
            )}
          </ClientOnly>
        )}
        <div className="contenedor hero-in">
          <div className="hero-txt">
            {t.insignia && (
              <span className="pastilla pastilla-blanca">
                <Icon name="star" size={16} /> {t.insignia}
              </span>
            )}
            <h1 className="hero-titulo">
              {t.titulo.map((linea, i) => (
                <span key={i}>{linea}</span>
              ))}
            </h1>
            <p className="hero-texto">{t.texto}</p>
            <div className="hero-ctas">
              <Boton to="/agendar" icono="arrow">
                {t.botonPrincipal}
              </Boton>
              <Boton to="/servicios" variante="borde">
                {t.botonSecundario}
              </Boton>
            </div>
            {modo3d === 'webgl' && (
              <p className="hero-pista" aria-hidden="true">
                <Icon name="paw" size={16} /> Mueve el ratón o haz clic para soplar las huellitas
              </p>
            )}
          </div>
          <MascotaPelo key={JSON.stringify(t.mascota)} contenedor={hero} mascota={t.mascota} />
        </div>
        <Ola />
      </section>

      <section className="seccion crema">
        <div className="contenedor">
          <div className="pilares">
            {t.pilares.map((p, i) => (
              <Reveal key={p.titulo} delay={i * 90}>
                <Tilt className="pilar">
                  <span className="pilar-ico">
                    <Icon name={p.icono} size={28} />
                  </span>
                  <h3>{p.titulo}</h3>
                  <p>{p.texto}</p>
                </Tilt>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="seccion crema fundador" aria-labelledby="t-fundador">
        <div className="contenedor fundador-grid">
          <Reveal className="fundador-foto-wrap">
            <Tilt className="fundador-marco" max={8}>
              <Foto src={fundador.foto} alt={`${fundador.nombre}, fundador de ${c.clinica.nombre}`} icono="steto" etiqueta="Foto del fundador" className="fundador-foto" />
              <span className="sello">
                <Icon name="paw" size={18} /> Fundador
              </span>
            </Tilt>
          </Reveal>
          <Reveal delay={120}>
            <span className="sobretitulo">{t.fundadorSobretitulo}</span>
            <h2 id="t-fundador" className="titulo-lg">
              {fundador.nombre}
            </h2>
            <p className="cargo">{fundador.cargo}</p>
            <blockquote className="cita">“{fundador.cita}”</blockquote>
            <p>{fundador.bio}</p>
            <ul className="chips">
              {fundador.datos.map((d) => (
                <li key={d}>
                  <Icon name="check" size={16} /> {d}
                </li>
              ))}
            </ul>
            <Boton to="/nosotros" variante="secundario" icono="arrow">
              {t.fundadorBoton}
            </Boton>
          </Reveal>
        </div>
      </section>

      <section className="seccion menta" aria-labelledby="t-quienes">
        <Ola color="var(--menta)" arriba />
        <div className="contenedor">
          <Reveal className="centro">
            <span className="sobretitulo">{t.mvvSobretitulo}</span>
            <h2 id="t-quienes" className="titulo-lg">
              {t.mvvTitulo}
            </h2>
          </Reveal>
          <div className="mvv">
            <Reveal delay={0}>
              <Tilt className="mvv-card">
                <Icon name="target" size={32} />
                <h3>Misión</h3>
                <p>{mision}</p>
              </Tilt>
            </Reveal>
            <Reveal delay={100}>
              <Tilt className="mvv-card mvv-marino">
                <Icon name="eye" size={32} />
                <h3>Visión</h3>
                <p>{vision}</p>
              </Tilt>
            </Reveal>
            <Reveal delay={200}>
              <Tilt className="mvv-card">
                <Icon name="heart" size={32} />
                <h3>Valores</h3>
                <ul>
                  {valores.map((v) => (
                    <li key={v}>
                      <Icon name="paw" size={14} /> {v}
                    </li>
                  ))}
                </ul>
              </Tilt>
            </Reveal>
          </div>
          <div className="cifras">
            {cifras.map((c) => (
              <div key={c.etiqueta} className="cifra">
                <b>
                  <Contador valor={c.valor} sufijo={c.sufijo} />
                </b>
                <span>{c.etiqueta}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="seccion crema" aria-labelledby="t-inst">
        <Ola color="var(--crema)" arriba />
        <div className="contenedor">
          <Reveal className="centro">
            <span className="sobretitulo">{t.instSobretitulo}</span>
            <h2 id="t-inst" className="titulo-lg">
              {t.instTitulo}
            </h2>
            <p className="intro">{t.instTexto}</p>
          </Reveal>
          <div className="instalaciones">
            {t.instalaciones.map((it, i) => (
              <Reveal key={it.titulo} delay={(i % 3) * 90}>
                <Tilt className="inst-card">
                  <Foto src={it.foto} alt={it.titulo} icono={it.icono} etiqueta={`Foto: ${it.titulo}`} className="inst-foto" />
                  <div className="inst-txt">
                    <h3>{it.titulo}</h3>
                    <p>{it.texto}</p>
                  </div>
                </Tilt>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="seccion turquesa" aria-labelledby="t-serv">
        <Ola color="var(--turquesa)" arriba />
        <div className="contenedor">
          <Reveal className="centro">
            <span className="sobretitulo sobretitulo-claro">{t.servSobretitulo}</span>
            <h2 id="t-serv" className="titulo-lg blanco">
              {t.servTitulo}
            </h2>
          </Reveal>
          <div className="serv-chips">
            {servicios.map((s, i) => (
              <Reveal key={s.slug} delay={i * 50}>
                <Link to={`/servicios/${s.slug}`} className="serv-chip">
                  <Icon name={s.icono} size={22} /> {s.nombre}
                </Link>
              </Reveal>
            ))}
          </div>
          <div className="centro">
            <Boton to="/servicios" variante="blanco" icono="arrow">
              {t.servBoton}
            </Boton>
          </div>
        </div>
      </section>

      {OFERTAS_ACTIVO && (
        <section className="seccion crema" aria-labelledby="t-ofer">
          <Ola color="var(--crema)" arriba />
          <div className="contenedor">
            <div className="ofer-cab">
              <Reveal>
                <span className="sobretitulo">{t.oferSobretitulo}</span>
                <h2 id="t-ofer" className="titulo-lg">
                  {t.oferTitulo}
                </h2>
              </Reveal>
              <CuentaRegresiva fin={c.ofertasFin} ciclo={c.ofertasCiclo} />
            </div>
            <div className="ofertas">
              {destacadas.map((o, i) => (
                <Reveal key={o.id || i} delay={i * 100}>
                  <Tilt className="oferta">
                    <span className="oferta-etq">{o.etiqueta}</span>
                    <h3>{o.nombre}</h3>
                    <p>{o.texto}</p>
                    <div className="oferta-precio">
                      <b>{precio(o.precio)}</b>
                      {o.antes > 0 && <s>{precio(o.antes)}</s>}
                    </div>
                    <Boton to={`/agendar?servicio=${encodeURIComponent(o.nombre)}`} variante="secundario">
                      Reservar
                    </Boton>
                  </Tilt>
                </Reveal>
              ))}
            </div>
            <div className="centro">
              <Boton to="/ofertas" icono="arrow">
                {t.oferBoton}
              </Boton>
            </div>
          </div>
        </section>
      )}

      <section className="seccion menta" aria-labelledby="t-explora">
        <Ola color="var(--menta)" arriba />
        <div className="contenedor">
          <Reveal className="centro">
            <span className="sobretitulo">{t.explorarSobretitulo}</span>
            <h2 id="t-explora" className="titulo-lg">
              {t.explorarTitulo}
            </h2>
          </Reveal>
          <div className="accesos">
            {t.accesos
              .map((a) =>
                !OFERTAS_ACTIVO && a.to === '/ofertas'
                  ? { to: '/planes', icono: 'shield', titulo: 'Planes', texto: 'Salud preventiva' }
                  : a,
              )
              .map((a, i) => (
              <Reveal key={a.to} delay={(i % 3) * 80}>
                <Tilt as={Link} to={a.to} className="acceso">
                  <span className="acceso-ico">
                    <Icon name={a.icono} size={30} />
                  </span>
                  <span className="acceso-txt">
                    <b>{a.titulo}</b>
                    <small>{a.texto}</small>
                  </span>
                  <Icon name="arrow" className="acceso-flecha" />
                </Tilt>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="seccion crema" aria-labelledby="t-res">
        <Ola color="var(--crema)" arriba />
        <div className="contenedor">
          <Reveal className="centro">
            <span className="sobretitulo">{t.resenasSobretitulo}</span>
            <h2 id="t-res" className="titulo-lg">
              {t.resenasTitulo}
            </h2>
          </Reveal>
          <Reveal>
            <CarruselResenas resenas={resenas} />
          </Reveal>
          <Reveal className="banda-cta">
            <div>
              <h2>{t.ctaTitulo}</h2>
              <p>{t.ctaTexto}</p>
            </div>
            <Boton to="/agendar" icono="arrow">
              {t.ctaBoton}
            </Boton>
          </Reveal>
        </div>
      </section>
    </>
  )
}
