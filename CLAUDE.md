# VetCan · contexto del proyecto (léelo antes de trabajar)

Sitio web de varias páginas para la clínica veterinaria **VetCan – Spa & Veterinaria** (Lima, Perú),
con panel de administración propio. Este archivo resume lo hecho y lo pendiente para que cualquier chat
nuevo continúe sin perder contexto. **Actualízalo al terminar cada cambio importante.**

> **`ACTIVAR.md`** es la guía para el usuario de todo lo que falta encender o programar (publicar, dominio,
> panel D1/R2, libro, correo con Resend, pedidos/citas, API). Si cambias algo de eso, actualízala también.

## 🌐 Publicado (2026-10-29)

- **GitHub:** https://github.com/justweb8/vetcan (rama `main`). La versión anterior del sitio (7 archivos HTML) quedó en el
  historial; no se borró la historia. **Commits firmados solo como "José David <justweb8@gmail.com>", SIN la línea
  Co-Authored-By de Claude** (pedido explícito del usuario: no debe decir que lo subió Claude).
- **Cloudflare Pages:** proyecto `vetcan` en la cuenta justweb8@gmail.com → https://vetcan.pages.dev. Build `npm run build`,
  salida `dist`, `NODE_VERSION=22`. Cada `git push` a `main` publica solo. En esa cuenta también están `josedavid`,
  `hospedaya`, `vitalpet-app` y el worker `peludos-jaen-demo`: no tocarlos.
- **Límites gratis (verificado en la doc oficial, 2026-10-29):** 100 proyectos Pages por cuenta (hay 5), 500 builds/mes y 1 a la
  vez (compartidos), 100 dominios por proyecto, 20.000 archivos por sitio. Lo estático es gratis e ilimitado **solo si no invoca
  Functions**; las Functions cuentan para 100.000 solicitudes/día compartidas con Workers de toda la cuenta (se reinicia a las
  00:00 UTC = 19:00 Perú). Por eso `public/_routes.json` limita las Functions a `/api/*` y `/media/*` (antes el `_middleware.js`
  de la raíz corría en cada archivo: el contador subió de 2 a 308 solo con pruebas). Pendiente confirmar en el panel de Cloudflare
  (Workers y Pages → "Solicitudes de hoy") que visitar la web ya no sube el contador.
- Para publicar cambios: commit (sin trailer de Claude) y `git push` desde `vetcan/` (Git Credential Manager ya tiene la
  cuenta justweb8).

## ⚠️ Panel APAGADO (decisión del 2026-10-29)

El dueño (Elquin, hermano del usuario) **no quiere el panel por ahora**. Se apagó sin borrar nada:

- Interruptor único: `src/ajustes.js` → `PANEL_ACTIVO = false`. Con `false`: la ruta `/admin` no se crea
  (da 404), `ContenidoProvider` no pide `/api/contenido`, `functions/_middleware.js` responde 404 a `/api/*` y
  `/media/*` (el resto del sitio pasa normal), y el Libro de Reclamaciones genera código y constancia en el
  navegador y abre WhatsApp a la clínica (más botones "Enviar por WhatsApp" / "Enviar por correo").
- `wrangler.toml`: los bloques D1 y R2 están **comentados** para poder publicar en Cloudflare sin crearlos
  (`npm run panel:db` no funciona mientras estén comentados).
- Para encenderlo: `PANEL_ACTIVO = true` + descomentar D1/R2 en `wrangler.toml` (ver `PANEL.md`, "Activar el panel").
- Mientras esté apagado, el contenido se cambia editando `src/contenido.json`.
- Probado: `/admin`, `/api/*`, `/media/*` → 404; `/`, `/servicios`, `/libro-de-reclamaciones` → 200; reclamo arma
  el mensaje de WhatsApp con todos los datos; la página no hace peticiones a `/api`.

## ⚠️ Libro de Reclamaciones APAGADO (decisión del 2026-10-29)

La tienda no cobra en la web (el carrito deriva a WhatsApp), así que el usuario decidió no mostrar el libro virtual.

- Interruptor: `src/ajustes.js` → `LIBRO_ACTIVO = false`. La ruta `/libro-de-reclamaciones` no se crea (404),
  no sale en el sitemap, ni en el pie (Layout) ni en Términos (Legal.jsx). El código (`LibroReclamaciones.jsx`)
  sigue intacto.
- El texto "Reclamos" de `legal.terminos` en `contenido.json` se cambió a "escríbenos por WhatsApp o correo, o
  acércate a la clínica". **Al reactivar el libro, vuelve a mencionar el Libro de Reclamaciones virtual ahí.**
- Si algún día se cobra en la web (pasarela de pago), por ley en Perú hay que reactivarlo.

## Sobre el usuario

- Se llama **José David**; es desarrollador de sistemas web (portafolio: https://josedavid.pages.dev). La clínica es de su
  hermano (Elquin).

- Habla español (Perú), de forma coloquial; responde siempre en español, claro y sin jerga técnica.
- No es programador: explica qué cambió y cómo verlo (localhost), no detalles internos.
- Quiere todo rápido y fluido en celulares de gama media/baja, buen SEO y seguridad.
- Plan de despliegue: localhost → GitHub → Cloudflare Pages. **Aún no tiene cuenta de Cloudflare**
  ni repositorio (la carpeta no es un repo git todavía).
- También está creando su propio **sistema para clínicas veterinarias** (reservas, registro de mascotas)
  y quiere conectarlo con esta web por API (ver "Pendientes").

## Decisiones de diseño (no cambiar sin preguntar)

- Referencia visual: blowout.nativosia.com (fuente Fredoka, títulos grandes en mayúsculas, olas, efecto 3D),
  con **huellitas** en vez de burbujas. Paleta del logo: turquesa `#1bb8ae`, marino `#0a4472` / `#002a54`.
- **No copiar código, imágenes ni el gato de blowout.nativosia.com** (es trabajo de Nativos IA que venden en
  su curso). El usuario lo pidió y se rechazó; se hizo un efecto propio.
- Portada: **Golden Retriever** (foto Unsplash recortada) sentado sobre una plataforma blanca con sombra.
  Efecto propio en WebGL (`MascotaPelo.jsx`): la secadora mueve solo el pelo del contorno, del cuello hacia
  abajo (nunca la cabeza), con potencia suave; parpadea; demo automática de la secadora.
  El usuario pidió explícitamente: no deformar, no secar la cabeza, poca potencia, que no "flote".
- Inicio corto con: enfoque, fundador (Dr. Carlos Mendoza) con foto, misión/visión/valores, instalaciones,
  ofertas destacadas con cuenta regresiva, accesos a subpáginas, reseñas.
- Cada servicio tiene foto y página propia con duración, frecuencia, ideal para, pasos, incluye,
  antes de venir y preguntas frecuentes.
- **Enfoque de textos (pedido del usuario, 2026-10-29): 70 % clínica veterinaria, 30 % spa.** Lema
  "Clínica Veterinaria & Spa"; portada "Prevenir. Curar. Consentir."; 13 servicios (11 clínicos + "Baño y corte"
  y "Baño medicado"). Dermatología y Baño medicado ya tienen foto (Unsplash, ver FOTOS.txt).
- **Datos reales (de su Facebook, facebook.com/VetCanJaen):** la clínica está en **Jaén, Cajamarca** (NO en Lima):
  Calle Marañón 320, parte alta (ex clínica municipal). Celular y WhatsApp 939 857 490, correo
  clinivetcan@gmail.com. **Horario: lunes a sábado 8:00 a 20:00; domingo solo urgencias; urgencias 24 h todos los días** (corregido por el usuario; su Facebook dice "siempre abierto", no hacerle caso). Instagram vetcan.clinicaveterinaria, TikTok @vetcan.21.
  "Recomendado por el 100 % (28 opiniones)". **8 años de experiencia, 4 médicos veterinarios** (pedido del
  usuario). `clinica.distrito` = "Jaén" (se usa en títulos y SEO) y `clinica.ciudad` = "Cajamarca" (región).
  Se quitó la insignia de estrellas de la portada (`inicio.insignia` vacío = no se muestra).
  `clinica.desde` = 2018 es una suposición (8 años); confirmar. Aún de muestra: RUC/razón social, fundador
  (nombre, CMVP, universidad), equipo, precios, ofertas, productos y reseñas.
- **Ofertas: cuenta regresiva de 10 horas que se repite** (`ofertasCiclo: 10`): se calcula desde una hora fija (`Date.now() % 10 h`), así sigue corriendo al recargar y todos ven el mismo tiempo. 0 = usar `ofertasFin`.
- **Mapa de Contacto:** `loading="eager"` + preconnect a Google y un fondo con pin y dirección que se ve al instante (Google tarda ~3 s la primera vez).
- **SEO local Jaén (2026-10-29):** el usuario quiere salir primero en Google para todo lo de mascotas en Jaén.
  Hecho: `seoTitulo`/`seoDescripcion` con "Jaén" en cada página (`paginas.*`, `inicio.*`) y en cada servicio;
  `Seo.jsx` acepta `tituloCompleto`, `tipo`, `imagen` y exporta `schemaClinica` (VeterinaryCare con dirección, CP 06801,
  `openingHoursSpecification`, `areaServed` desde `clinica.zonas`, `hasOfferCatalog`, `geo` si `clinica.geo` tiene datos),
  `schemaWeb`, `schemaFaq`. Sección **Consejos** (`/consejos`, `/consejos/:slug`, `contenido.consejos`, páginas
  `Consejos.jsx` y `ConsejoDetalle.jsx`) con 7 guías locales que enlazan a su servicio (`servicio` = slug) y el servicio
  enlaza a sus guías. "Consejos" está en el menú y reemplazó a "Planes" en los accesos del inicio. Editable en el panel
  (sección "Consejos (guías)"). Pendiente fuera del código (ver ACTIVAR.md, paso 1.5): agregar la web a la ficha de
  Google, enlace "Pedir reseñas", Search Console, dominio propio, Cloudflare Web Analytics.
- **Ficha de Google Maps (real):** "VET CAN SPA & CLÍNICA VETERINARIA", 4.8 ★ con 68 reseñas, cid 13838737753294135510,
  coordenadas -5.7152742, -78.8052428 (ya en `clinica.geo`). La ficha **no tiene sitio web** todavía. Datos en
  `clinica.google` (`maps`, `resenas`, `resenar` = enlace "Pedir reseñas" pendiente) y `clinica.otrosNombres`.
  **El usuario NO quiere mostrar en la web la nota (4.8), la cantidad de reseñas ni botones de Google** ("Ver reseñas",
  "Déjanos tu reseña"): quedan solo como datos internos/SEO. El mapa de Contacto usa la dirección (no el nombre) para que
  la tarjeta de Google no muestre la nota. Reseñas del inicio: carrusel (`CarruselResenas` en Inicio.jsx), título "Lo que
  dicen nuestros clientes". Siguen siendo **de muestra**: el usuario quiere todas las reales de 5 ★ con nombre; Claude no
  las copia de Google por su cuenta (son textos de terceros): el usuario debe pegarlas en el chat.
- **Consejos orientados a la clínica:** cada guía muestra arriba "¿Prefieres que lo veamos nosotros?" con su
  servicio y precio; la guía de baño ahora es "¿Bañar a tu perro en casa o en la veterinaria?" (slug nuevo).
- **Revisión completa tipo tester (2026-10-29):** se probó todo (31 páginas, 48 enlaces, 59 recursos, carrito, citas,
  filtros, FAQ, menú móvil, sin desborde a 375 px, cabeceras de seguridad, JSON-LD válido, sin secretos en `dist`). Corregido:
  fecha de citas en hora local (antes UTC); domingos sin citas (`paginas.agendar.diasSinCitas`); no se agenda una hora ya
  pasada; `?servicio=` solo acepta servicios/ofertas/planes existentes; Urgencias no se agenda (botón Llamar + WhatsApp, y
  no está en la lista de citas); ofertas vencidas se ocultan solas (`useOfertasVigentes` en ui.jsx); `precio()` formatea
  decimales; `tel()` agrega +51; al entrar de cero la página empieza arriba (se limpia la posición guardada de React Router);
  `/img/*` con caché de 7 días; `browsing-topics` en vez de `interest-cohort`; JSON-LD escapa `<`; `scripts/sitemap.mjs`
  borra `dist/.vite` y el código de lo apagado (Panel, LibroReclamaciones) del build.
- **Pie de página compacto en celular (≤600 px):** se ocultan la descripción y "Páginas" (repite el menú ☰); Contacto son 3
  botones en fila (Llamar · WhatsApp · Correo). Pasó de 1172 px a 624 px de alto. En computadora no cambia.
- **Crédito del desarrollador:** el usuario es **José David** (portafolio https://josedavid.pages.dev, "desarrollador de sistemas
  web"). El pie muestra "Desarrollado por José David" con enlace (`pie.credito` en contenido.json; reemplaza a `pie.firma`), y
  el JSON-LD `WebSite` lleva `creator` (Person). Enlace sin nofollow para que ayude al SEO de su portafolio.
- **Segunda revisión completa (2026-10-29):** todo OK (31 páginas, 107 enlaces/archivos, 18 navegaciones internas, carrito,
  citas, carrusel, cifras, móvil sin desborde, 18 intentos de acceso indebido → 404, consola limpia). Agregado
  `src/components/ErrorRuta.jsx` (`errorElement` de la ruta raíz): si falla una navegación (p. ej. se publicó una versión nueva
  con la página abierta) se recarga sola una vez y si no, muestra "Un momento…" con botón Recargar. Sello "Fundador" ya no se
  corta en celular. **Ojo al probar en local:** `wrangler pages dev` no relee `dist/_headers` al recompilar y el hash CSP del
  script `__VITE_REACT_SSG_HASH__` cambia en cada build → reiniciar el servidor (vetcan-panel) después de `npm run build`.
- **Planes de salud: "Muy pronto"** (`paginas.planes.pronto = true`): marca de agua y sin botón para unirse.

## Stack y comandos (carpeta `vetcan/`)

- Vite 8 + React 19 + react-router-dom 6 + **vite-react-ssg** (HTML pre-renderizado, `dirStyle: 'flat'`),
  beasties (CSS crítico), three + @react-three/fiber (huellitas 3D solo en PCs potentes).
- Backend: **Cloudflare Pages Functions** (`functions/`), **D1** (base de datos, `schema.sql`),
  **R2** (fotos subidas). Configuración en `wrangler.toml` (el `database_id` es un marcador).

```bash
npm run dev        # diseño, http://localhost:5173 (proxy de /api y /media al 8788)
npm run panel:db   # una vez: crea la base de datos local
npm run panel      # build + servidor local con base de datos: http://localhost:8788 y /admin
npm run build      # traer-contenido → SSG → sitemap/robots/hashes CSP
```

`.claude/launch.json` (en la carpeta padre) tiene `vetcan-dev`, `vetcan-preview` y `vetcan-panel`.

## Estructura

- `src/contenido.json`: **todo el contenido** (textos, precios, servicios, equipo, legal…). Es la base
  con la que se construye el HTML. `src/contenido.jsx` lo expone con `useContenido()` (más `precio`,
  `waLink`, `tel`) y al abrir la página pide `/api/contenido` para mostrar al instante lo guardado en el panel.
  `src/combinar.js` mezcla lo guardado sobre la base (campos nuevos no rompen nada).
  **Ya no existe `src/data.js`.**
- `src/pages/`: Inicio, Servicios (+ `TarjetaServicio`, `Preguntas`), ServicioDetalle, Ofertas, Planes,
  Tienda, Nosotros, Agendar (envía por WhatsApp), Contacto (mapa), Legal (Términos y Privacidad),
  LibroReclamaciones, NoEncontrada.
- `src/components/`: Layout (menú, pie con enlaces legales, WhatsApp flotante), MascotaPelo, Hero3D,
  Carrito (pedido por WhatsApp, guardado en localStorage), Seo (JSON-LD), Icon (`nombresIconos`), ui.
- `src/admin/`: panel `/admin` (ruta fuera del Layout, CSS propio que no carga en la web pública).
  `esquema.js` define **qué se edita** (secciones y campos); `Campos.jsx` es el motor de formularios
  (texto, párrafo, número, fecha, sí/no, ícono, imagen con reducción a WebP en el navegador, lista,
  colección); `Panel.jsx` tiene login/activación, guardado, borrador local, Reclamos, Historial, Mi cuenta.
  **Para hacer editable algo nuevo:** agrégalo a `contenido.json`, úsalo con `useContenido()` y añade
  el campo en `esquema.js`.
- `functions/api/`: `contenido` (GET público / PUT con sesión, valida la forma y guarda versión),
  `login`, `activar` (crea o resetea la cuenta del dueño con `ADMIN_SETUP_TOKEN` + `ADMIN_EMAIL`),
  `sesion` (GET / DELETE), `clave`, `imagenes` (sube a R2), `historial` (listar / restaurar),
  `reclamos` (POST público, GET con sesión) y `reclamos/[id]` (responder). `functions/media/[[ruta]].js`
  sirve las fotos de R2. Utilidades y seguridad en `server/util.js`.
- `public/_headers`: CSP estricta (los scripts en línea se permiten por hash, que calcula
  `scripts/sitemap.mjs`), HSTS, etc. `/admin` lleva `no-store` y `noindex`.
- Documentación para el usuario: `LEEME.md`, `PANEL.md` (cómo conectar Cloudflare paso a paso), `FOTOS.txt`.

## Pruebas locales

- `.dev.vars` (no se sube) tiene `ADMIN_EMAIL`, `ADMIN_SETUP_TOKEN` y la contraseña de prueba sugerida.
  Primera vez en `/admin`: "¿Primera vez o olvidaste tu contraseña?". La base local está en `.wrangler/`.
- Probado y funcionando: activación, login, guardar (se ve al instante en la web), subir fotos, historial,
  borrador recuperable, libro de reclamaciones de punta a punta, panel en celular, y seguridad
  (401 sin sesión, CSRF por origen, bloqueo tras 5 intentos, rutas de /media cerradas).

## Trampas conocidas

- React 19 inyecta `<link rel="preload">` para `<img>` fuera de `<picture>` y rompe la hidratación:
  usar `fetchPriority="low"` (logo del menú) o meter la imagen en `<picture>`.
- En el Bash de esta PC, los `\\` dentro de heredocs se colapsan: para ediciones con barras invertidas
  usa la herramienta Edit, no scripts de node en heredoc.
- `sharp` y `@imgly/background-removal-node` en el mismo proceso chocan: ejecútalos por separado.
  Usa rutas `C:/...` (no `/c/...`) con sharp. Las herramientas de imágenes se instalan en el scratchpad.
- `wrangler pages dev` deja procesos `workerd.exe` vivos; ciérralos antes de borrar `.wrangler/state`.
- Si se cambia la foto de la mascota, hay que ajustar los ojos y el cuello en el panel (Portada → Avanzado).

## Pendientes / ideas (en orden sugerido)

1. **Pedidos y citas en el panel + API para el sistema del usuario** (propuesto, esperando su respuesta):
   guardar en D1 los pedidos del carrito y las citas antes de abrir WhatsApp; sección "Pedidos y citas"
   con estados; webhooks firmados (HMAC) hacia su sistema con reintentos; endpoints `/api/v1/...`
   protegidos con clave de API; opcionalmente horas libres desde su sistema. Multi-clínica: id + secreto
   por sitio. Actualizar la política de privacidad si los datos pasan a su sistema.
2. ~~Publicar~~ (hecho: vetcan.pages.dev). Falta: Google (ACTIVAR.md paso 1.5) y, si compran dominio, conectarlo en Cloudflare
   y poner el dominio real en `contenido.json` → `sitio.url`.
3. Enviar por correo la copia del reclamo al cliente (requiere un servicio de correo, p. ej. Resend).
4. Aún no editables desde el panel: nombres del menú, algunos botones fijos ("Reservar", "Ver detalles",
   "Unirme al plan"), etiquetas de formularios y colores.
5. Reemplazar datos y fotos de muestra por los reales (teléfonos, precios, fundador, equipo, RUC).
   Que un abogado revise términos y privacidad.
6. `npm audit`: 2 avisos moderados de React Router 6 que no aplican aquí; se resuelven migrando a v7.
