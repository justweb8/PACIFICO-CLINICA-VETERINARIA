import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import base from './contenido.json'
import { combinar } from './combinar'
import { PANEL_ACTIVO, TIENDA_DEL_SISTEMA } from './ajustes'

// Todo el contenido de la página. Se edita desde el panel (/admin).
// contenido.json es la copia con la que se construye el HTML (bueno para Google);
// al abrir la página se pide la versión más nueva a /api/contenido, así los cambios se ven al instante.

export { base as contenidoBase }

const conAyudas = (c) => ({
  ...c,
  precio: (n) => `${c.clinica.moneda} ${Number.isInteger(+n) ? +n : (+n).toFixed(2)}`,
  waLink: (texto) => `https://wa.me/${c.clinica.whatsapp}?text=${encodeURIComponent(texto)}`,
  // Celulares de Perú (9 dígitos) llevan +51 para que funcionen también desde chips extranjeros.
  tel: (n) => {
    const d = String(n).replace(/[^\d+]/g, '')
    return `tel:${/^9\d{8}$/.test(d) ? `+51${d}` : d}`
  },
})

const Ctx = createContext(conAyudas(base))

export function ContenidoProvider({ children }) {
  const [datos, setDatos] = useState(base)

  useEffect(() => {
    let vivo = true
    if (PANEL_ACTIVO) {
      fetch('/api/contenido', { headers: { accept: 'application/json' } })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (vivo && d?.contenido && d.version > (base.version || 0)) setDatos((prev) => ({ ...prev, ...combinar(base, d.contenido), version: d.version }))
        })
        .catch(() => {})
    }
    if (TIENDA_DEL_SISTEMA) {
      fetch('/api/catalogo', { headers: { accept: 'application/json' } })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (!vivo || !Array.isArray(d?.items)) return
          const vivos = d.items
            .filter((it) => (it.section || (it.type === 'service' ? 'servicios' : 'tienda')) === 'tienda')
            .map((it) => {
              const stockQty = it.stock_qty == null ? null : Math.max(0, Math.floor(Number(it.stock_qty) || 0))
              return {
                id: String(it.id),
                nombre: it.name,
                categoria: it.category || 'Productos',
                precio: Number(it.price || 0),
                precioOriginal: Number(it.regular_price ?? it.price ?? 0),
                descuento: Number(it.discount_percent || 0),
                foto: it.photoUrl || '',
                icono: 'bowl',
                descripcion: it.description || '',
                top: Boolean(it.featured),
                stockQty,
                agotado: it.stock === 'out' || (stockQty !== null && stockQty <= 0),
              }
            })
          setDatos((prev) => ({ ...prev, productos: vivos }))
        })
        .catch(() => {})
    }
    return () => {
      vivo = false
    }
  }, [])

  const valor = useMemo(() => conAyudas(datos), [datos])
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>
}

export const useContenido = () => useContext(Ctx)
