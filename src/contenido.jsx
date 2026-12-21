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

const CLAVE_SEDE = 'vetcan-sede'

const normalizarProductos = (items) =>
  items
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

export function ContenidoProvider({ children }) {
  const [datos, setDatos] = useState(base)
  const [sedes, setSedes] = useState([])
  const [sedeSlug, setSedeSlug] = useState('')
  const [cargandoCatalogo, setCargandoCatalogo] = useState(Boolean(TIENDA_DEL_SISTEMA))
  const [packs, setPacks] = useState([])
  const [packsActivos, setPacksActivos] = useState(false)
  const [cargandoPacks, setCargandoPacks] = useState(Boolean(TIENDA_DEL_SISTEMA))

  const cargarPorSede = useMemo(
    () => (slug, sigueVivo = () => true) => {
      const qs = slug ? `?sede=${encodeURIComponent(slug)}` : ''
      setCargandoCatalogo(true)
      setCargandoPacks(true)
      fetch(`/api/catalogo${qs}`, { headers: { accept: 'application/json' } })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (sigueVivo() && Array.isArray(d?.items)) setDatos((prev) => ({ ...prev, productos: normalizarProductos(d.items) }))
        })
        .catch(() => {})
        .finally(() => {
          if (sigueVivo()) setCargandoCatalogo(false)
        })

      fetch(`/api/packs${qs}`, { headers: { accept: 'application/json' } })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (!sigueVivo() || !d) return
          setPacksActivos(Boolean(d.enabled))
          setPacks(Boolean(d.enabled) && Array.isArray(d.items) ? d.items : [])
        })
        .catch(() => {})
        .finally(() => {
          if (sigueVivo()) setCargandoPacks(false)
        })
    },
    [],
  )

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
      let guardada = ''
      try {
        guardada = localStorage.getItem(CLAVE_SEDE) || ''
      } catch {
        guardada = ''
      }
      fetch('/api/sedes', { headers: { accept: 'application/json' } })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (!vivo) return
          const lista = Array.isArray(d?.branches) ? d.branches : []
          setSedes(lista)
          const valida = lista.find((b) => b.slug === guardada)?.slug || d?.defaultSlug || lista[0]?.slug || ''
          setSedeSlug(valida)
          try {
            if (valida) localStorage.setItem(CLAVE_SEDE, valida)
          } catch {
            /* almacenamiento no disponible */
          }
          cargarPorSede(valida, () => vivo)
        })
        .catch(() => {
          if (vivo) {
            setCargandoCatalogo(false)
            setCargandoPacks(false)
          }
        })
    }
    return () => {
      vivo = false
    }
  }, [cargarPorSede])

  const cambiarSede = useMemo(
    () => (nuevoSlug) => {
      if (!nuevoSlug || nuevoSlug === sedeSlug) return
      setSedeSlug(nuevoSlug)
      try {
        localStorage.setItem(CLAVE_SEDE, nuevoSlug)
      } catch {
        /* almacenamiento no disponible */
      }
      cargarPorSede(nuevoSlug, () => true)
    },
    [sedeSlug, cargarPorSede],
  )

  const sedeActiva = useMemo(() => sedes.find((s) => s.slug === sedeSlug) || sedes[0] || null, [sedes, sedeSlug])
  const multiSede = sedes.length > 1

  const valor = useMemo(
    () => ({
      ...conAyudas(datos),
      sedes,
      sedeSlug,
      sedeActiva,
      multiSede,
      cambiarSede,
      cargandoCatalogo,
      packs,
      packsActivos,
      cargandoPacks,
    }),
    [datos, sedes, sedeSlug, sedeActiva, multiSede, cambiarSede, cargandoCatalogo, packs, packsActivos, cargandoPacks],
  )
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>
}

export const useContenido = () => useContext(Ctx)
