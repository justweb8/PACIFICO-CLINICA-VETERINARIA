import { Link } from 'react-router-dom'
import { useContenido } from '../contenido'
import Seo, { schemaMigas } from '../components/Seo'
import { CabeceraPagina } from '../components/ui'
import { LIBRO_ACTIVO } from '../ajustes'

const fechaLarga = (iso) => {
  const [a, m, d] = iso.split('-').map(Number)
  const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
  return `${d} de ${meses[m - 1]} de ${a}`
}

function PaginaLegal({ titulo, ruta, descripcion, secciones }) {
  const c = useContenido()
  const { legal, clinica } = c
  return (
    <>
      <Seo titulo={titulo} descripcion={descripcion} ruta={ruta} schema={schemaMigas(c, [{ nombre: titulo, ruta }])} />
      <CabeceraPagina etiqueta="Legal" titulo={titulo} texto={`Actualizado el ${fechaLarga(legal.actualizado)}`} />
      <section className="seccion crema">
        <div className="contenedor legal">
          {secciones.map((s, i) => (
            <section key={i}>
              <h2>
                {i + 1}. {s.titulo}
              </h2>
              {s.texto.split(/\n+/).map((p, k) => (
                <p key={k}>{p}</p>
              ))}
            </section>
          ))}
          <aside className="legal-datos">
            <b>{legal.razonSocial}</b>
            <span>RUC {legal.ruc}</span>
            <span>{legal.direccionFiscal}</span>
            <span>
              <a href={`mailto:${clinica.email}`}>{clinica.email}</a> · {clinica.telefono}
            </span>
            {LIBRO_ACTIVO && <Link to="/libro-de-reclamaciones">Libro de Reclamaciones</Link>}
          </aside>
        </div>
      </section>
    </>
  )
}

export function Terminos() {
  const { legal, clinica } = useContenido()
  return (
    <PaginaLegal
      titulo="Términos y condiciones"
      ruta="/terminos"
      descripcion={`Términos y condiciones de uso del sitio web y los servicios de ${clinica.nombre}.`}
      secciones={legal.terminos}
    />
  )
}

export function Privacidad() {
  const { legal, clinica } = useContenido()
  return (
    <PaginaLegal
      titulo="Política de privacidad"
      ruta="/privacidad"
      descripcion={`Cómo ${clinica.nombre} protege y usa tus datos personales, según la Ley N.º 29733.`}
      secciones={legal.privacidad}
    />
  )
}
