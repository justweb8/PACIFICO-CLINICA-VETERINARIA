import { useEffect } from 'react'
import { useRouteError } from 'react-router-dom'

// Si algo falla al cambiar de página (por ejemplo, se publicó una versión nueva mientras el cliente
// tenía la página abierta y ya no existen los archivos viejos), se recarga sola una vez.
// Si vuelve a fallar, muestra un mensaje amable con un botón para recargar.
const CLAVE = 'vetcan-recarga'

export default function ErrorRuta() {
  const error = useRouteError()

  useEffect(() => {
    console.error(error)
    try {
      const ultima = Number(sessionStorage.getItem(CLAVE) || 0)
      if (Date.now() - ultima > 15000) {
        sessionStorage.setItem(CLAVE, String(Date.now()))
        window.location.reload()
      }
    } catch {
      /* almacenamiento no disponible */
    }
  }, [error])

  return (
    <main className="error-ruta">
      <img src="/logo-icon.png?v=2" alt="" width="72" height="72" />
      <h1>Un momento…</h1>
      <p>Hubo un problema al cargar esta página. Recárgala y vuelve a intentarlo.</p>
      <div className="error-ruta-btns">
        <button className="btn btn-primario" onClick={() => window.location.reload()}>
          <span>Recargar</span>
        </button>
        <a className="btn btn-secundario" href="/">
          <span>Ir al inicio</span>
        </a>
      </div>
    </main>
  )
}
