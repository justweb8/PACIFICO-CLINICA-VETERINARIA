import { Head } from 'vite-react-ssg'
import { Boton, CabeceraPagina } from '../components/ui'
import { useContenido } from '../contenido'

export function Component() {
  const { clinica, paginas } = useContenido()
  return (
    <>
      <Head>
        <title>{`Página no encontrada · ${clinica.nombre}`}</title>
        <meta name="robots" content="noindex" />
      </Head>
      <CabeceraPagina etiqueta="Error 404" titulo={paginas.noEncontrada.titulo} texto={paginas.noEncontrada.texto}>
        <div className="hero-ctas">
          <Boton to="/" variante="blanco" icono="arrow">
            Ir al inicio
          </Boton>
        </div>
      </CabeceraPagina>
    </>
  )
}
