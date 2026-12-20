import { useContenido } from '../contenido'
import Icon from '../components/Icon'
import Seo, { schemaMigas } from '../components/Seo'
import { Boton, CabeceraPagina, Contador, Foto, Reveal, Tilt } from '../components/ui'

export function Component() {
  const c = useContenido()
  const { cifras, equipo, fundador, mision, valores, vision } = c
  const t = c.paginas.nosotros
  return (
    <>
      <Seo titulo={t.seoTitulo} descripcion={t.seoDescripcion} ruta="/nosotros" schema={schemaMigas(c, [{ nombre: 'Nosotros', ruta: '/nosotros' }])} />
      <CabeceraPagina etiqueta={t.etiqueta} titulo={t.titulo} texto={t.texto} />

      <section className="seccion crema fundador">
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
            <span className="sobretitulo">{t.historia}</span>
            <h2 className="titulo-lg">{fundador.nombre}</h2>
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
          </Reveal>
        </div>
      </section>

      <section className="seccion menta" id="equipo">
        <div className="contenedor">
          <Reveal className="centro">
            <span className="sobretitulo">{t.equipoSobretitulo}</span>
            <h2 className="titulo-lg">{t.equipoTitulo}</h2>
          </Reveal>
          <div className="equipo">
            {equipo.map((p, i) => (
              <Reveal key={p.nombre + i} delay={(i % 4) * 90}>
                <Tilt className="miembro">
                  <Foto src={p.foto} alt={p.nombre} icono="steto" etiqueta="Foto" className="miembro-foto" />
                  <h3>{p.nombre}</h3>
                  <p>{p.rol}</p>
                  {p.bio && <small className="miembro-bio">{p.bio}</small>}
                </Tilt>
              </Reveal>
            ))}
          </div>
          <div className="centro">
            <Boton to="/agendar" icono="arrow">
              {t.equipoBoton}
            </Boton>
          </div>
        </div>
      </section>

      <section className="seccion crema">
        <div className="contenedor">
          <div className="mvv">
            <Tilt className="mvv-card">
              <Icon name="target" size={32} />
              <h3>Misión</h3>
              <p>{mision}</p>
            </Tilt>
            <Tilt className="mvv-card mvv-marino">
              <Icon name="eye" size={32} />
              <h3>Visión</h3>
              <p>{vision}</p>
            </Tilt>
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
    </>
  )
}
