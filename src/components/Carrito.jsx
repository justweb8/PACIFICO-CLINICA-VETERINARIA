import { createContext, useContext, useEffect, useState } from 'react'
import { useContenido } from '../contenido'
import Icon from './Icon'

const Ctx = createContext(null)
const CLAVE = 'vetcan-carrito'

export function CarritoProvider({ children }) {
  const [items, setItems] = useState({})
  const [abierto, setAbierto] = useState(false)
  const { productos } = useContenido()

  useEffect(() => {
    try {
      const guardado = JSON.parse(localStorage.getItem(CLAVE) || '{}')
      // Solo se aceptan productos que existen, con cantidades enteras razonables.
      const limpio = {}
      for (const [id, n] of Object.entries(guardado))
        if (productos.some((p) => p.id === id) && Number.isInteger(n) && n > 0 && n < 100) limpio[id] = n
      setItems(limpio)
    } catch {
      /* almacenamiento no disponible */
    }
  }, [productos])

  const guardar = (nuevo) => {
    setItems(nuevo)
    try {
      localStorage.setItem(CLAVE, JSON.stringify(nuevo))
    } catch {
      /* almacenamiento no disponible */
    }
  }

  const agregar = (id) => {
    guardar({ ...items, [id]: Math.min(99, (items[id] || 0) + 1) })
    setAbierto(true)
  }
  const cambiar = (id, d) => {
    const n = (items[id] || 0) + d
    const nuevo = { ...items }
    if (n <= 0) delete nuevo[id]
    else nuevo[id] = Math.min(99, n)
    guardar(nuevo)
  }
  const cantidad = Object.values(items).reduce((a, b) => a + b, 0)

  return (
    <Ctx.Provider value={{ items, agregar, cambiar, cantidad, abierto, setAbierto, vaciar: () => guardar({}) }}>
      {children}
    </Ctx.Provider>
  )
}

export const useCarrito = () => useContext(Ctx)

export function PanelCarrito() {
  const { items, cambiar, abierto, setAbierto } = useCarrito()
  const { productos, precio, waLink, paginas, clinica } = useContenido()
  const lista = productos.filter((p) => items[p.id])
  const total = lista.reduce((s, p) => s + p.precio * items[p.id], 0)

  useEffect(() => {
    if (!abierto) return
    const esc = (e) => e.key === 'Escape' && setAbierto(false)
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [abierto, setAbierto])

  const pedido =
    `Hola ${clinica.nombre}, quiero hacer este pedido:\n` +
    lista.map((p) => `• ${items[p.id]} x ${p.nombre} (${precio(p.precio * items[p.id])})`).join('\n') +
    `\nTotal: ${precio(total)}`

  return (
    <>
      <div className={`velo ${abierto ? 'on' : ''}`} onClick={() => setAbierto(false)} aria-hidden="true" />
      <aside className={`carrito ${abierto ? 'on' : ''}`} aria-label="Carrito" inert={!abierto}>
        <div className="carrito-top">
          <h2>Tu carrito</h2>
          <button className="icono-btn" onClick={() => setAbierto(false)} aria-label="Cerrar carrito">
            <Icon name="x" />
          </button>
        </div>
        {lista.length === 0 ? (
          <p className="carrito-vacio">
            <Icon name="paw" size={40} />
            Aún no agregas nada.
          </p>
        ) : (
          <>
            <ul className="carrito-lista">
              {lista.map((p) => (
                <li key={p.id}>
                  <span className="carrito-ico">
                    <Icon name={p.icono} />
                  </span>
                  <span className="carrito-nom">
                    {p.nombre}
                    <small>{precio(p.precio)}</small>
                  </span>
                  <span className="carrito-cant">
                    <button onClick={() => cambiar(p.id, -1)} aria-label={`Quitar uno de ${p.nombre}`}>
                      <Icon name="minus" size={16} />
                    </button>
                    <b>{items[p.id]}</b>
                    <button onClick={() => cambiar(p.id, 1)} aria-label={`Agregar uno de ${p.nombre}`}>
                      <Icon name="plus" size={16} />
                    </button>
                  </span>
                </li>
              ))}
            </ul>
            <div className="carrito-total">
              <span>Total</span>
              <b>{precio(total)}</b>
            </div>
            <a className="btn btn-primario btn-ancho" href={waLink(pedido)} target="_blank" rel="noopener noreferrer">
              <span>Pedir por WhatsApp</span>
              <Icon name="whatsapp" size={18} />
            </a>
            <p className="nota">{paginas.tienda.nota}</p>
          </>
        )}
      </aside>
    </>
  )
}
