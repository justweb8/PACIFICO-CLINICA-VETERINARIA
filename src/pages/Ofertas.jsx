import { useContenido } from '../contenido'
import Seo, { schemaMigas } from '../components/Seo'
import { Boton, CabeceraPagina, CuentaRegresiva, Reveal, Tilt, useOfertasVigentes } from '../components/ui'

const fecha = (iso) => {
  const [a, m, d] = iso.split('-').map(Number)
  const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
  return `${d} ${meses[m - 1]} ${a}`
}

export function Component() {
  const c = useContenido()
  const { precio } = c
  const ofertas = useOfertasVigentes(c.ofertas)
  const p = c.paginas.ofertas
  return (
    <>
      <Seo titulo={p.seoTitulo} descripcion={p.seoDescripcion} ruta="/ofertas" schema={schemaMigas(c, [{ nombre: 'Ofertas', ruta: '/ofertas' }])} />
      <CabeceraPagina etiqueta={p.etiqueta} titulo={p.titulo} texto={p.texto}>
        <CuentaRegresiva fin={c.ofertasFin} ciclo={c.ofertasCiclo} />
      </CabeceraPagina>
      <section className="seccion crema">
        <div className="contenedor">
          <div className="ofertas ofertas-todas">
            {ofertas.map((o, i) => (
              <Reveal key={o.id || i} delay={(i % 3) * 90}>
                <Tilt className={`oferta ${o.destacada ? 'oferta-top' : ''}`}>
                  <span className="oferta-etq">{o.etiqueta}</span>
                  <h2>{o.nombre}</h2>
                  <p>{o.texto}</p>
                  <div className="oferta-precio">
                    <b>{precio(o.precio)}</b>
                    {o.antes > 0 && <s>{precio(o.antes)}</s>}
                  </div>
                  {o.vence && <small className="oferta-vence">Válida hasta el {fecha(o.vence)}</small>}
                  <Boton to={`/agendar?servicio=${encodeURIComponent(o.nombre)}`} variante="secundario">
                    Reservar
                  </Boton>
                </Tilt>
              </Reveal>
            ))}
          </div>
          <p className="nota centro">{p.nota}</p>
        </div>
      </section>
    </>
  )
}
