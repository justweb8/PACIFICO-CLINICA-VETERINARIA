import { createContext, useContext, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { TIENDA_DEL_SISTEMA } from '../ajustes'
import { useContenido } from '../contenido'
import Icon from './Icon'

const Ctx = createContext(null)
const CLAVE = 'vetcan-carrito'
const CLAVE_META = 'vetcan-carrito-meta'

const maxPermitido = (p) => {
  if (!p || p.agotado) return 0
  if (p.stockQty == null) return 99
  return Math.min(99, Math.max(0, Math.floor(Number(p.stockQty) || 0)))
}

const leerJson = (k) => {
  try {
    return JSON.parse(localStorage.getItem(k) || '{}')
  } catch {
    return {}
  }
}

export function CarritoProvider({ children }) {
  const [items, setItems] = useState({})
  const [faltantes, setFaltantes] = useState([])
  const [abierto, setAbierto] = useState(false)
  const [avisoStock, setAvisoStock] = useState('')
  const { productos, cargandoCatalogo } = useContenido()

  useEffect(() => {
    if (cargandoCatalogo) return
    const guardado = leerJson(CLAVE)
    const meta = leerJson(CLAVE_META)
    const limpio = {}
    const sinStock = []
    const nuevaMeta = { ...meta }
    let cambio = false

    for (const [id, n] of Object.entries(guardado)) {
      if (!Number.isInteger(n) || n <= 0) continue
      const savedMeta = meta[id]
      let prod = productos.find((p) => p.id === id)
      if (!prod && savedMeta?.nombre) {
        const nomNorm = savedMeta.nombre.trim().toLowerCase()
        prod = productos.find((p) => p.nombre.trim().toLowerCase() === nomNorm)
        if (prod && prod.id !== id) cambio = true
      }
      const max = maxPermitido(prod)
      if (prod && max > 0) {
        const qty = Math.min(max, n)
        limpio[prod.id] = (limpio[prod.id] || 0) + qty
        if (limpio[prod.id] > max) limpio[prod.id] = max
        nuevaMeta[prod.id] = { nombre: prod.nombre, precio: prod.precio, foto: prod.foto, icono: prod.icono }
      } else if (savedMeta?.nombre || prod) {
        sinStock.push({
          id,
          qty: n,
          nombre: prod?.nombre || savedMeta?.nombre || 'Producto',
          precio: prod?.precio ?? savedMeta?.precio ?? 0,
          foto: prod?.foto || savedMeta?.foto || '',
          icono: prod?.icono || savedMeta?.icono || 'bowl',
        })
      }
    }
    setItems(limpio)
    setFaltantes(sinStock)
    if (cambio) {
      const combinado = { ...limpio }
      for (const f of sinStock) combinado[f.id] = f.qty
      try {
        localStorage.setItem(CLAVE, JSON.stringify(combinado))
        localStorage.setItem(CLAVE_META, JSON.stringify(nuevaMeta))
      } catch {
        /* almacenamiento no disponible */
      }
    }
  }, [productos, cargandoCatalogo])

  const guardar = (nuevo, extraFaltantes = faltantes) => {
    setItems(nuevo)
    const combinado = { ...nuevo }
    for (const f of extraFaltantes) combinado[f.id] = f.qty
    try {
      localStorage.setItem(CLAVE, JSON.stringify(combinado))
      const meta = leerJson(CLAVE_META)
      for (const id of Object.keys(nuevo)) {
        const prod = productos.find((p) => p.id === id)
        if (prod) meta[id] = { nombre: prod.nombre, precio: prod.precio, foto: prod.foto, icono: prod.icono }
      }
      localStorage.setItem(CLAVE_META, JSON.stringify(meta))
    } catch {
      /* almacenamiento no disponible */
    }
  }

  const quitarFaltante = (id) => {
    const rest = faltantes.filter((f) => f.id !== id)
    setFaltantes(rest)
    guardar(items, rest)
  }

  const agregar = (id) => {
    const prod = productos.find((p) => p.id === id)
    const max = maxPermitido(prod)
    const actual = items[id] || 0
    if (max <= 0) {
      setAvisoStock(prod ? `${prod.nombre} está agotado.` : '')
      return
    }
    if (actual >= max) {
      setAvisoStock(`Stock máximo para ${prod.nombre}: ${max} unid.`)
      setAbierto(true)
      return
    }
    setAvisoStock('')
    guardar({ ...items, [id]: actual + 1 })
    setAbierto(true)
  }
  const cambiar = (id, d) => {
    const prod = productos.find((p) => p.id === id)
    const max = maxPermitido(prod)
    const n = (items[id] || 0) + d
    const nuevo = { ...items }
    if (n <= 0 || max <= 0) {
      delete nuevo[id]
      setAvisoStock('')
    } else if (n > max) {
      nuevo[id] = max
      setAvisoStock(prod ? `Stock máximo para ${prod.nombre}: ${max} unid.` : '')
    } else {
      nuevo[id] = n
      setAvisoStock('')
    }
    guardar(nuevo)
  }
  const cantidad = Object.values(items).reduce((a, b) => a + b, 0) + faltantes.reduce((a, b) => a + b.qty, 0)

  const vaciarTodo = () => {
    setFaltantes([])
    guardar({}, [])
  }

  return (
    <Ctx.Provider value={{ items, faltantes, quitarFaltante, agregar, cambiar, cantidad, abierto, setAbierto, avisoStock, maxPermitido, vaciar: vaciarTodo }}>
      {children}
    </Ctx.Provider>
  )
}

export const useCarrito = () => useContext(Ctx)

function CarritoThumb({ prod }) {
  const [fallo, setFallo] = useState(false)
  return (
    <span className="carrito-ico">
      {prod.foto && !fallo ? (
        <img
          src={prod.foto}
          alt={prod.nombre}
          className="carrito-foto"
          loading="lazy"
          onError={() => setFallo(true)}
        />
      ) : (
        <Icon name={prod.icono} />
      )}
    </span>
  )
}

export function PanelCarrito() {
  const { items, faltantes, quitarFaltante, cambiar, abierto, setAbierto, avisoStock, maxPermitido } = useCarrito()
  const { productos, precio, waLink, paginas, clinica, multiSede, sedeActiva } = useContenido()
  const lista = productos.filter((p) => items[p.id])
  const total = lista.reduce((s, p) => s + p.precio * items[p.id], 0)
  const hayFaltantes = faltantes.length > 0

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
          <div>
            <h2>Tu carrito</h2>
            {multiSede && sedeActiva && <small className="carrito-sede-tag">Sede: {sedeActiva.name}</small>}
          </div>
          <button className="icono-btn" onClick={() => setAbierto(false)} aria-label="Cerrar carrito">
            <Icon name="x" />
          </button>
        </div>
        {avisoStock && <p className="carrito-aviso" role="status">{avisoStock}</p>}
        {lista.length === 0 && !hayFaltantes ? (
          <div className="carrito-vacio">
            <Icon name="paw" size={40} />
            <span>Aún no agregas nada.</span>
            {TIENDA_DEL_SISTEMA && (
              <Link className="btn btn-secundario btn-chico carrito-rastreo" to="/pedido" onClick={() => setAbierto(false)}>
                Sigue tu pedido
              </Link>
            )}
          </div>
        ) : (
          <>
            <ul className="carrito-lista">
              {lista.map((p) => {
                const max = maxPermitido(p)
                const alTope = items[p.id] >= max
                return (
                  <li key={p.id}>
                    <CarritoThumb prod={p} />
                    <span className="carrito-nom">
                      {p.nombre}
                      <small>
                        {precio(p.precio)}
                        {p.stockQty != null && ` · Disp: ${p.stockQty}`}
                      </small>
                    </span>
                    <span className="carrito-cant">
                      <button onClick={() => cambiar(p.id, -1)} aria-label={`Quitar uno de ${p.nombre}`}>
                        <Icon name="minus" size={16} />
                      </button>
                      <b>{items[p.id]}</b>
                      <button
                        onClick={() => cambiar(p.id, 1)}
                        disabled={alTope}
                        title={alTope ? `Máximo disponible: ${max}` : undefined}
                        aria-label={`Agregar uno de ${p.nombre}`}
                      >
                        <Icon name="plus" size={16} />
                      </button>
                    </span>
                  </li>
                )
              })}
              {faltantes.map((f) => (
                <li key={`falta-${f.id}`} className="carrito-item-falta">
                  <CarritoThumb prod={f} />
                  <span className="carrito-nom">
                    {f.nombre}
                    <small className="carrito-falta-txt">No disponible en {sedeActiva?.name || 'esta sede'}</small>
                  </span>
                  <button type="button" className="btn btn-secundario btn-chico" onClick={() => quitarFaltante(f.id)}>
                    Quitar
                  </button>
                </li>
              ))}
            </ul>
            {hayFaltantes && (
              <p className="carrito-aviso" role="alert">
                En {sedeActiva?.name || 'esta sede'} no hay stock de algunos productos. Quítalos o cambia de sede para continuar.
              </p>
            )}
            <div className="carrito-total">
              <span>Total</span>
              <b>{precio(total)}</b>
            </div>
            {TIENDA_DEL_SISTEMA ? (
              <>
                {hayFaltantes ? (
                  <button type="button" className="btn btn-primario btn-ancho" disabled>
                    <span>Quita los productos sin stock en esta sede</span>
                  </button>
                ) : (
                  <Link className="btn btn-primario btn-ancho" to="/checkout" onClick={() => setAbierto(false)}>
                    <span>Ir a pagar y elegir entrega</span>
                    <Icon name="arrow" size={18} />
                  </Link>
                )}
                <a className="btn btn-secundario btn-ancho carrito-wa-alt" href={waLink(pedido)} target="_blank" rel="noopener noreferrer">
                  <span>O pedir por WhatsApp</span>
                  <Icon name="whatsapp" size={18} />
                </a>
              </>
            ) : (
              <a className="btn btn-primario btn-ancho" href={waLink(pedido)} target="_blank" rel="noopener noreferrer">
                <span>Pedir por WhatsApp</span>
                <Icon name="whatsapp" size={18} />
              </a>
            )}
            <p className="nota">{paginas.tienda.nota}</p>
            {TIENDA_DEL_SISTEMA && (
              <Link className="link-simple carrito-rastreo-link" to="/pedido" onClick={() => setAbierto(false)}>
                ¿Ya compraste? Sigue tu pedido y mira tu QR
              </Link>
            )}
          </>
        )}
      </aside>
    </>
  )
}
