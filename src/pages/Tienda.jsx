import { useState } from 'react'
import { Link } from 'react-router-dom'
import { TIENDA_DEL_SISTEMA } from '../ajustes'
import { useContenido } from '../contenido'
import Icon from '../components/Icon'
import Seo, { schemaMigas } from '../components/Seo'
import { CabeceraPagina, Foto, Reveal, Tilt } from '../components/ui'
import { useCarrito } from '../components/Carrito'

export function Component() {
  const { agregar, items, maxPermitido } = useCarrito()
  const c = useContenido()
  const { precio, productos, sedes, sedeSlug, multiSede, cambiarSede, cargandoCatalogo } = c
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
          {multiSede && (
            <div className="sedes-bar" role="group" aria-label="Elige tu sede">
              <span className="sedes-lbl">Elige tu sede:</span>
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
          <div className="filtros" role="tablist" aria-label="Categorías">
            {categorias.map((c) => (
              <button key={c} role="tab" aria-selected={cat === c} className={cat === c ? 'on' : ''} onClick={() => setCat(c)}>
                {c}
              </button>
            ))}
            {TIENDA_DEL_SISTEMA && (
              <Link to="/pedido" className="btn-rastreo">
                Sigue tu pedido
              </Link>
            )}
          </div>
          {cargandoCatalogo && productos.length === 0 ? <p>Cargando productos de la sede...</p> : null}
          <div className="productos">
            {lista.map((p, i) => {
              const enCarrito = items[p.id] || 0
              const max = maxPermitido(p)
              const alTope = !p.agotado && enCarrito >= max
              const sinAgregar = p.agotado || alTope
              return (
                <Reveal key={p.id} delay={(i % 3) * 80}>
                  <Tilt className="producto">
                    {p.top && <span className="prod-etq">Más vendido</span>}
                    {p.agotado && <span className="prod-etq prod-agotado">Agotado</span>}
                    {!p.agotado && Number(p.descuento) > 0 && Number(p.precioOriginal) > Number(p.precio) && (
                      <span className="prod-etq prod-desc">-{Number(p.descuento)}%</span>
                    )}
                    <Foto src={p.foto} alt={p.nombre} icono={p.icono} className="prod-foto" />
                    <small>{p.categoria}</small>
                    <h2>{p.nombre}</h2>
                    {p.stockQty != null && !p.agotado && (
                      <span className="prod-stock">
                        {p.stockQty <= 3 ? `Últimas ${p.stockQty} unid.` : `Disponible: ${p.stockQty} unid.`}
                      </span>
                    )}
                    <div className="prod-pie">
                      <div className="prod-precios">
                        {Number(p.descuento) > 0 && Number(p.precioOriginal) > Number(p.precio) && (
                          <s>{precio(p.precioOriginal)}</s>
                        )}
                        <b>{precio(p.precio)}</b>
                      </div>
                      <button className="btn btn-secundario btn-chico" disabled={sinAgregar} onClick={() => agregar(p.id)}>
                        <span>{p.agotado ? 'Agotado' : alTope ? `Máx (${max})` : 'Agregar'}</span>
                        {!sinAgregar && <Icon name="plus" size={16} />}
                      </button>
                    </div>
                  </Tilt>
                </Reveal>
              )
            })}
          </div>
        </div>
      </section>
    </>
  )
}
