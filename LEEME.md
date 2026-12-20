# VetCan · sitio web

Sitio de varias páginas en React + Vite. Cada página se pre-renderiza como HTML estático (bueno para Google) y luego se vuelve interactiva.

> **¿Qué falta activar?** El panel `/admin` y el Libro de Reclamaciones están apagados por ahora.
> Todo lo que se puede activar después (publicar, dominio, panel, fotos, libro, API) está explicado paso a paso
> en **[ACTIVAR.md](ACTIVAR.md)**.

## Comandos

```bash
npm install        # la primera vez
npm run dev        # desarrollo en http://localhost:5173
npm run build      # genera la carpeta dist/ lista para publicar
npm run preview    # prueba dist/ en http://localhost:4173
```

## Dónde cambiar las cosas

- **Todo el contenido** (textos, precios, servicios, ofertas, teléfonos, WhatsApp, horario, equipo, fotos, términos):
  en `src/contenido.json`. **El panel `/admin` está apagado por ahora**; se enciende en `src/ajustes.js`
  (ver [PANEL.md](PANEL.md), "Activar el panel"). Con el panel encendido, el dueño edita todo desde `/admin`.
- **Dominio final** (para SEO, sitemap y redes): en el panel, *Datos de la clínica → Dirección de la página web*.
- **Fotos reales:** ver `FOTOS.txt` (van en `public/img/`)
- **Colores:** variables al inicio de `src/styles.css`

## Publicar en Cloudflare Pages

1. Sube esta carpeta a un repositorio de GitHub.
2. En Cloudflare: Workers & Pages → Create → Pages → Connect to Git → elige el repositorio.
3. Configuración del build:
   - Framework preset: **None**
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Variable de entorno: `NODE_VERSION` = `22`
4. Cuando tengas el dominio propio, cámbialo en `SITE_URL` y vuelve a publicar.

## SEO incluido

- HTML pre-renderizado por página, con título, descripción, URL canónica y etiquetas Open Graph/Twitter.
- Datos estructurados JSON-LD (`VeterinaryCare`, `Service`, migas de pan).
- `sitemap.xml` y `robots.txt` generados en cada build.
- Página 404 con `noindex`.

## Seguridad incluida

- Cabeceras en `public/_headers` (Cloudflare las aplica): CSP estricta, HSTS, anti-clickjacking, `nosniff`, Referrer-Policy y Permissions-Policy.
- Los scripts en línea se permiten por hash (no se usa `unsafe-inline` para JavaScript); el build calcula los hashes.
- Las citas, pedidos y (con el panel apagado) los reclamos se envían por WhatsApp; la página no guarda datos personales.
- El panel `/admin`, cuando se active, tiene su propia seguridad: ver [PANEL.md](PANEL.md).
- Formularios con validación y límite de longitud; enlaces externos con `noopener noreferrer`.
- `npm audit` reporta 2 avisos moderados en React Router 6 (redirección con `<Link>` controlado por el usuario y deserialización de errores SSR). Aquí no aplican porque todos los enlaces son fijos y no hay SSR en vivo. Se resuelven al migrar a React Router 7.
