import { useState } from 'react'
import { useContenido } from '../contenido'
import Icon from '../components/Icon'
import Seo, { schemaMigas } from '../components/Seo'
import { CabeceraPagina, Foto, Reveal, Tilt } from '../components/ui'
import { useCarrito } from '../components/Carrito'

export function Component() {
  const { agregar } = useCarrito()
  const c = useContenido()
  const { precio, productos } = c
  const t = c.paginas.tienda
  const categorias = ['Todo', ...new Set(productos.map((p) => p.categoria))]
  const [cat, setCat] = useState('Todo')
  const lista = cat === 'Todo' ? productos : productos.filter((p) => p.categoria === cat)

  return (
    <>
      <Seo titulo={t.seoTitulo} descripcion={t.seoDescripcion} ruta="/tienda" schema={schemaMigas(c, [{ nombre: 'Tienda', ruta: '/tienda' }])} />
      <CabeceraPagina etiqueta={t.etiqueta} titulo={t.titulo} texto={t.texto} />
      <section className="seccion crema">
        <div className="contenedor">
          <div className="filtros" role="tablist" aria-label="Categorías">
            {categorias.map((c) => (
              <button key={c} role="tab" aria-selected={cat === c} className={cat === c ? 'on' : ''} onClick={() => setCat(c)}>
                {c}
              </button>
            ))}
          </div>
          <div className="productos">
            {lista.map((p, i) => (
              <Reveal key={p.id} delay={(i % 3) * 80}>
                <Tilt className="producto">
                  {p.top && <span className="prod-etq">Más vendido</span>}
                  {p.agotado && <span className="prod-etq prod-agotado">Agotado</span>}
                  <Foto src={p.foto} alt={p.nombre} icono={p.icono} className="prod-foto" />
                  <small>{p.categoria}</small>
                  <h2>{p.nombre}</h2>
                  <div className="prod-pie">
                    <b>{precio(p.precio)}</b>
                    <button className="btn btn-secundario btn-chico" disabled={p.agotado} onClick={() => agregar(p.id)}>
                      <span>{p.agotado ? 'Agotado' : 'Agregar'}</span>
                      {!p.agotado && <Icon name="plus" size={16} />}
                    </button>
                  </div>
                </Tilt>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}
