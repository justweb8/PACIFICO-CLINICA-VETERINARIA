# Guía para activar después

Esta guía junta **todo lo que está apagado o pendiente** en la página de VetCan y explica, paso a paso,
cómo activarlo cuando lo decidan. No hace falta hacerlo todo: cada parte se activa por separado.

> **Truco:** si abres esta carpeta en un chat de Claude Code, puedes decirle por ejemplo
> *"Sigue ACTIVAR.md y activa el panel"* y él hace la parte técnica contigo.

---

## Resumen rápido

| Qué | Estado hoy | ¿Ya está programado? | Dónde se enciende | Necesita |
|---|---|---|---|---|
| Publicar la página en internet | **Hecho:** https://vetcan.pages.dev | Sí | — | GitHub + Cloudflare (gratis) |
| Panel de administración `/admin` | **Apagado** | Sí, completo | `src/ajustes.js` → `PANEL_ACTIVO` | Cloudflare D1 + R2 |
| Fotos subidas desde el panel | Apagado (va con el panel) | Sí | Igual que el panel | Cloudflare R2 |
| Libro de Reclamaciones virtual | **Apagado** | Sí, completo | `src/ajustes.js` → `LIBRO_ACTIVO` | Nada (o el panel) |
| Copia del reclamo al correo del cliente | No existe | **No**, falta programarlo | — | Servicio de correo (Resend) |
| Pedidos y citas en el panel | No existe | **No**, falta programarlo | — | El panel encendido |
| API para conectar tu sistema veterinario | No existe | **No**, falta programarlo | — | El panel encendido |
| Dominio propio (ej. `vetcan.pe`) | No hay | — | Cloudflare | Comprar el dominio |
| Salir en Google (SEO local) | Página lista | Sí | Google Business + Search Console | Publicar primero (paso 1.5) |
| Analítica de visitas | No activada | — | Cloudflare (un clic) | Publicar primero (paso 1.5) |

Orden recomendado: **1) Publicar → 2) Dominio → 3) Google (paso 1.5) → 4) Panel → 5) Libro → 6) lo que falta programar.**

---

## ¿Supabase, Cloudinary o Cloudflare?

**Solo necesitas Cloudflare.** No hace falta Supabase ni Cloudinary. El panel ya está hecho para Cloudflare,
que trae todo junto y tiene plan gratis:

| Lo que hace falta | Con Cloudflare (lo que usamos) | Equivale a… |
|---|---|---|
| Publicar la página | **Cloudflare Pages** | Vercel, Netlify |
| Base de datos (textos, reclamos, usuarios) | **Cloudflare D1** | Supabase (base de datos) |
| Guardar las fotos que sube el dueño | **Cloudflare R2** | Cloudinary, Supabase Storage |
| Inicio de sesión del dueño | **Programado por nosotros** (en `functions/`) | Supabase Auth |

Cambiar a Supabase o Cloudinary **sí se puede**, pero habría que reescribir la parte del servidor
(`functions/` y `server/`). No vale la pena: Cloudflare es gratis para una clínica y ya funciona.

**Costos aproximados** (revísalos en la web de Cloudflare antes de empezar, pueden cambiar):
- Cloudflare Pages, D1 y R2: **gratis** para el tamaño de esta página. R2 da 10 GB gratis y pide registrar
  una tarjeta, aunque no cobra si no pasas ese límite.
- Dominio: se paga una vez al año. Un `.com` es barato; un `.pe` o `.com.pe` cuesta más y se compra en
  punto.pe o en un revendedor.

---

## Paso 1 · Publicar la página (GitHub + Cloudflare Pages)

Esto se hace **una sola vez** y es la base de todo lo demás. Con el panel y el libro apagados, la página
funciona completa: el carrito y las citas se envían por WhatsApp.

### 1.1 Lo que necesitas instalar

- **Node.js 22 o más nuevo** (ya lo tienes: v24).
- **Git**: descárgalo de git-scm.com e instálalo con las opciones por defecto.
- Una cuenta en **github.com** y otra en **dash.cloudflare.com** (las dos son gratis).

### 1.2 Subir la carpeta a GitHub

1. En GitHub: botón **New repository** → nombre `vetcan` → **Private** → *Create repository*
   (no marques "Add a README").
2. En la terminal, dentro de la carpeta `vetcan`:

```bash
git init
```

```bash
git add .
```

```bash
git commit -m "Página VetCan"
```

```bash
git branch -M main
```

```bash
git remote add origin https://github.com/TU-USUARIO/vetcan.git
```

```bash
git push -u origin main
```

Cambia `TU-USUARIO` por tu usuario de GitHub. La primera vez se abre el navegador para que inicies sesión.

> Los archivos secretos (`.dev.vars`, `.wrangler/`) **no se suben**: ya están en `.gitignore`.

### 1.3 Conectar con Cloudflare Pages

1. En Cloudflare: **Workers & Pages → Create → Pages → Connect to Git**.
2. Autoriza GitHub y elige el repositorio `vetcan`.
3. Configuración:
   - Framework preset: **None**
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Variables de entorno: `NODE_VERSION` = `22`
4. **Save and Deploy**. En 1–2 minutos la página queda en `https://vetcan.pages.dev`
   (o un nombre parecido).

Desde ahora, **cada vez que subas cambios a GitHub** (`git add .`, `git commit -m "..."`, `git push`),
Cloudflare publica la nueva versión sola.

### 1.4 Dominio propio (opcional, recomendado para Google)

1. Compra el dominio (ej. `vetcan.pe`).
2. En Cloudflare Pages → tu proyecto → **Custom domains → Set up a custom domain** y sigue los pasos. Si el
   dominio se compró fuera de Cloudflare, te pedirá cambiar los "nameservers" donde lo compraste.
3. En `src/contenido.json` cambia `"sitio": { "url": ... }` por tu dominio (ej. `https://vetcan.pe`) y
   vuelve a subir. Eso corrige el sitemap, las etiquetas para Google y las redes sociales.
4. Registra la página en **Google Search Console** y el negocio en **Google Business Profile** (mapas).

---

## Paso 1.5 · Salir primero en Google en Jaén (SEO local)

### Lo que ya está hecho en la página

- **Títulos y descripciones con "Jaén"** en cada página y cada servicio, pensados para lo que la gente busca:
  "veterinaria en Jaén", "cirugía y esterilización de mascotas en Jaén", "baño y corte para perros en Jaén",
  "veterinaria de urgencias 24 horas en Jaén", "rayos X y ecografía veterinaria en Jaén", "veterinario para
  gatos en Jaén", etc.
- **Ficha de la clínica para Google** (datos estructurados `VeterinaryCare`): nombre, dirección, código postal,
  teléfono, horario, zonas que atienden (Jaén, Fila Alta, Bellavista…), redes, rango de precios y la lista de
  servicios. También preguntas frecuentes (`FAQPage`), servicios (`Service`), artículos (`Article`) y migas de pan.
- **Sección "Consejos"** (`/consejos`) con 7 guías: cómo bañar a tu perro, esterilización en Jaén, calendario de
  vacunas, garrapatas y pulgas en Jaén, golpe de calor, urgencias en Jaén y picazón en perros. Estas guías son
  las que hacen aparecer la página cuando alguien busca *"cómo bañar a mi perro"*, *"cada cuánto vacunar a mi
  perro"* o *"esterilizar gata en Jaén"*. Cada guía enlaza al servicio relacionado y viceversa.
- Cada servicio tiene un bloque "**[Servicio] en Jaén**" con la dirección y el teléfono.
- `sitemap.xml` (31 páginas) y `robots.txt` se generan solos en cada publicación.
- La página es rápida en celulares y está pre-renderizada (Google lee todo el texto sin esperar).

### Lo que tienes que hacer tú (después de publicar, en este orden)

**Importante:** nadie puede garantizar el puesto número 1 en Google. Lo que más pesa para "veterinaria en
Jaén" es la **ficha de Google Maps** y las **reseñas**; la página ayuda mucho, pero sola no basta. Con estos
pasos, una clínica real en una ciudad como Jaén suele aparecer arriba en pocas semanas o meses.

1. **Perfil de Empresa de Google (Google Business Profile)** — es lo MÁS importante.
   La clínica **ya tiene ficha** en Google Maps: *VET CAN SPA & CLÍNICA VETERINARIA*, 4.8 ★ con 68 reseñas
   (google.com/maps?cid=13838737753294135510). Lo que falta en ella:
   - **Confirmar que el dueño la administra:** entra a business.google.com con el correo de la clínica. Si la
     ficha aparece en tu cuenta, perfecto. Si dice "¿Eres el propietario?" o "Reclamar esta empresa", reclámala y
     verifícala (video, llamada o carta). Sin eso no puedes editarla ni responder reseñas.
   - **Agregar el sitio web** (hoy sale "Agregar sitio web"): pon la dirección de la página cuando esté publicada.
     Es el enlace más valioso que puede tener la web.
   - **Categorías:** principal **Veterinario**; secundarias *Hospital veterinario*, *Servicio de urgencias
     veterinarias* (si aparece), *Peluquería canina* o *Servicio de estética para mascotas*.
   - **Horario:** lunes a sábado 8:00–20:00; en "Más horarios" agrega las urgencias 24 h.
   - **Servicios** con precio (los mismos de la página), **descripción** que diga "clínica veterinaria en Jaén"
     y lo que hacen (cirugía, rayos X, ecografía, laboratorio, urgencias, baño).
   - **Fotos:** hoy tiene 16. Sube 30 o más, reales: fachada (para que la encuentren), recepción, quirófano,
     consultorio, equipo, pacientes y baños. Y sube fotos nuevas cada mes.
   - **Publicaciones:** una por semana (ofertas, consejos, casos). Puedes reutilizar las guías de "Consejos".
   - **Nombre:** no le agregues palabras como "mejor veterinaria Jaén"; Google puede suspender la ficha.
     Usa el nombre real y el mismo en todas partes.
2. **Reseñas en Google** (ya tienen 68, muy buen punto de partida):
   - En el Perfil de Empresa → **"Pedir reseñas"** → copia el enlace corto (es para tus clientes, no va en la página).
   - Imprime ese enlace como **código QR** en recepción y mándalo por WhatsApp después de cada atención.
   - **Responde todas las reseñas**, buenas y malas, con amabilidad y mencionando el servicio
     ("Gracias por confiar en nosotros para la cirugía de Max…").
   - Nunca compres reseñas ni las escribas tú: Google las borra y puede castigar la ficha.
   - Las reseñas de la página (carrusel del inicio) deben ser **reales**: copia las de 5 estrellas desde tu Perfil de
     Empresa (nombre + texto) y pásaselas a Claude, o ponlas en `resenas` de `src/contenido.json`.
3. **Google Search Console** (search.google.com/search-console):
   - Agrega la propiedad de tipo **Dominio** con tu dominio. Para verificar, Google te da un registro TXT:
     pégalo en Cloudflare → tu dominio → **DNS → Add record** (tipo TXT). No hay que tocar la página.
   - En **Sitemaps**, envía `https://tudominio/sitemap.xml`.
   - Ahí verás con qué búsquedas te encuentran, en qué posición sales y si hay errores.
4. **Bing Webmaster Tools** (bing.com/webmasters): "Importar desde Google Search Console" y listo.
5. **Enlaces que apuntan a tu web:** pon la dirección de la página en Facebook, Instagram, TikTok y WhatsApp
   Business. Si puedes, regístrala en directorios de Perú y pide a veterinarias amigas, tiendas de mascotas o
   municipalidad que te enlacen.
6. **Dominio propio** (paso 1.4): `vetcan.pe` o `vetcanjaen.com` posiciona mejor que `vetcan.pages.dev`.
   Después de cambiarlo, actualiza `sitio.url` en `src/contenido.json`.
7. **Escribe más guías** en "Consejos" cada mes (por ejemplo: "parvovirus en perros", "cuándo castrar a un
   gato", "qué comen los cachorros"). Cada guía nueva es una puerta más desde Google.

### Analítica (ver cuántas visitas tienes)

- **Recomendado: Cloudflare Web Analytics.** Es gratis, no usa cookies (no necesitas aviso de cookies) y ya está
  permitido en la página. En Cloudflare → tu proyecto de Pages → **Metrics → Web Analytics → Enable**. Un clic.
- **Google Analytics 4:** también se puede, pero usa cookies, así que hay que agregar un aviso de cookies y
  actualizar la política de privacidad. Si lo quieres, crea la propiedad en analytics.google.com, copia el ID
  (`G-XXXXXXX`) y pídele a Claude: *"Agrega Google Analytics con el ID G-XXXXXXX y el aviso de cookies"*.
- Search Console (punto 3) ya te dice qué buscan en Google para llegar a ti; con eso y Cloudflare Web
  Analytics es suficiente para empezar.

---

## Paso 2 · Activar el panel de administración

Con el panel, el dueño entra a `tudominio/admin` con su correo y contraseña y edita **todo**: WhatsApp,
teléfonos, horario, textos, precios, servicios (con todos sus detalles), equipo de veterinarios, ofertas y su
fecha de fin, estrellas y reseñas, preguntas frecuentes, términos, privacidad y fotos. Los cambios se ven al
instante. También guarda un historial para volver a una versión anterior.

### 2.1 Encenderlo en el código

1. Abre `src/ajustes.js` y cambia:
   ```js
   export const PANEL_ACTIVO = true
   ```
2. Abre `wrangler.toml` y **quita el `# `** del inicio de estas líneas para que queden así:
   ```toml
   [[d1_databases]]
   binding = "DB"
   database_name = "vetcan"
   database_id = "00000000-0000-0000-0000-000000000000"

   [[r2_buckets]]
   binding = "MEDIA"
   bucket_name = "vetcan-media"
   ```
   (El `database_id` lo reemplazas en el paso 2.3.)

### 2.2 Probarlo primero en tu PC (sin cuenta, sin costo)

1. Si no existe `.dev.vars`, copia `.dev.vars.example` con el nombre `.dev.vars` y pon un correo y un código
   largo de prueba.
2. Crea la base de datos de prueba (solo la primera vez):
   ```bash
   npm run panel:db
   ```
3. Arranca la página con el panel:
   ```bash
   npm run panel
   ```
4. Abre `http://localhost:8788/admin` → **"¿Primera vez o olvidaste tu contraseña?"** → escribe el correo y el
   código de `.dev.vars` → crea tu contraseña → entra.
5. Cambia algo (por ejemplo el WhatsApp), pulsa **Guardar y publicar** y mira `http://localhost:8788`.

Todo lo de prueba vive en `.wrangler/` y no se sube a ningún lado.

### 2.3 Conectarlo en Cloudflare (la versión real)

En la terminal, dentro de `vetcan`:

1. **Iniciar sesión en Cloudflare** (abre el navegador):
   ```bash
   npx wrangler login
   ```
2. **Crear la base de datos (D1):**
   ```bash
   npx wrangler d1 create vetcan
   ```
   Te muestra un `database_id` (algo como `a1b2c3d4-...`). **Cópialo y pégalo en `wrangler.toml`** en lugar de
   los ceros.
3. **Crear las tablas** en esa base:
   ```bash
   npx wrangler d1 execute vetcan --remote --file=schema.sql
   ```
4. **Activar el almacenamiento de fotos (R2):**
   - En dash.cloudflare.com → **R2 Object Storage** → *Purchase / Enable R2* (pide tarjeta; los primeros
     10 GB son gratis).
   - Luego crea el "bucket" (la carpeta de fotos):
     ```bash
     npx wrangler r2 bucket create vetcan-media
     ```
5. **Variables secretas.** En Cloudflare → tu proyecto de Pages → **Settings → Variables and Secrets** →
   *Add* (tipo **Secret**, en *Production*):

   | Nombre | Valor | Para qué |
   |---|---|---|
   | `ADMIN_EMAIL` | El correo del dueño | Solo ese correo puede crear la cuenta del panel |
   | `ADMIN_SETUP_TOKEN` | Un código largo y aleatorio (ver abajo) | Crear la contraseña la primera vez o recuperarla |
   | `DEPLOY_HOOK_URL` | URL del Deploy Hook (paso 6) | Que Google vea los cambios del panel |
   | `CONTENIDO_URL` | `https://tudominio/api/contenido` | Que cada publicación use lo guardado en el panel |

   Para generar el código secreto:
   ```bash
   node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"
   ```
   Dáselo al dueño **por un medio privado** (en persona o mensaje que se borre). No lo pongas en GitHub.
6. **Deploy Hook** (recomendado): Settings → **Builds → Deploy hooks** → *Add* → nombre "panel", rama `main` →
   copia la URL y guárdala como el secreto `DEPLOY_HOOK_URL`.
7. **Subir los cambios** (los de `ajustes.js` y `wrangler.toml`):
   ```bash
   git add .
   ```
   ```bash
   git commit -m "Activar panel"
   ```
   ```bash
   git push
   ```
8. Cuando termine de publicarse, entra a `https://tudominio/admin` → **"¿Primera vez…?"** → correo del dueño +
   código secreto → crea la contraseña. ¡Listo!

### 2.4 Cómo funcionan las fotos del panel

- El dueño elige una foto desde su celular o PC. **Antes de subirla**, el navegador la achica y la convierte a
  WebP (una foto de 4 MB queda en ~100 KB), así la página sigue rápida en celulares.
- Se guarda en **Cloudflare R2** y se muestra desde `tudominio/media/...`.
- Solo acepta JPG, PNG o WebP de hasta 5 MB (se revisa el archivo real, no solo el nombre).
- No hace falta Cloudinary ni Supabase.

### 2.5 Si el dueño olvida su contraseña

En `/admin` → "¿Primera vez o olvidaste tu contraseña?" → su correo + el mismo código secreto
(`ADMIN_SETUP_TOKEN`). Si quieres cambiar ese código, edítalo en Cloudflare y vuelve a publicar.

### 2.6 Seguridad que ya trae

Contraseña cifrada (PBKDF2), sesión de 8 horas en cookie segura, bloqueo tras 5 intentos fallidos, protección
contra ataques desde otras páginas, validación de todo lo que se guarda, `/admin` oculto para Google.
Más detalles en [PANEL.md](PANEL.md).

---

## Paso 3 · Activar el Libro de Reclamaciones virtual

**¿Cuándo es obligatorio?** En Perú, si la página **vende o cobra en línea** (pago con tarjeta, Yape por la web,
pasarela de pago), debe tener Libro de Reclamaciones virtual. Hoy la tienda solo arma el pedido y lo deriva a
WhatsApp, por eso está apagado. **Ojo:** el libro físico en el local de la clínica sigue siendo obligatorio.
Ante la duda, consúltalo con un abogado o contador.

### 3.1 Encenderlo

1. En `src/ajustes.js`:
   ```js
   export const LIBRO_ACTIVO = true
   ```
2. En `src/contenido.json`, busca `"titulo": "Reclamos"` (dentro de `legal` → `terminos`) y vuelve a mencionar
   el libro, por ejemplo:
   > Si no estás conforme con nuestra atención, puedes registrar un reclamo o queja en nuestro Libro de
   > Reclamaciones virtual. Responderemos en el plazo que establece la ley.
3. Revisa que en `src/contenido.json` → `legal` estén bien la **razón social, el RUC y la dirección fiscal**
   (salen en el libro).
4. Sube los cambios (`git add .`, `git commit -m "Activar libro"`, `git push`).

Vuelve a aparecer en el pie de página, en Términos y en el sitemap.

### 3.2 Cómo funciona según el panel

| | Panel **apagado** | Panel **encendido** |
|---|---|---|
| Dónde llega el reclamo | Al WhatsApp de la clínica (se abre solo) o por correo | Se guarda en la base de datos |
| Código | Se genera con la fecha y hora (ej. `R-20261029-143512`) | Correlativo (ej. `R-2026-000001`) |
| Dónde lo ve el dueño | En su WhatsApp | En el panel → **Reclamos**, con el plazo de 15 días hábiles |
| Constancia del cliente | Se muestra para imprimir | Se muestra para imprimir |

La ley pide responder en un **plazo máximo de 15 días hábiles**.

### 3.3 Copia automática al correo del cliente (falta programar)

La ley pide que el cliente reciba una copia de su reclamo. Hoy se imprime o guarda en pantalla. Para enviarla
por correo:

1. Crear cuenta en **resend.com** (tiene plan gratis) y verificar el dominio de la clínica (te da unos
   registros DNS que se agregan en Cloudflare).
2. Crear una **API key** en Resend y guardarla en Cloudflare como secreto `RESEND_API_KEY`.
3. Pedirle a Claude: *"Programa el envío de la copia del reclamo por correo con Resend"*. Necesita el panel
   encendido (se envía desde el servidor).

---

## Paso 4 · Lo que falta programar (ideas ya conversadas)

Estas partes **todavía no existen**. Cuando las quieras, pídeselas a Claude con estas frases. Todas necesitan
el panel encendido.

### 4.1 Pedidos y citas en el panel
> *"Guarda los pedidos del carrito y las citas en el panel antes de enviarlos a WhatsApp, con estados
> (nuevo, confirmado, atendido, cancelado)."*

Así el dueño ve en `/admin` todo lo que llegó, aunque se borre el chat de WhatsApp.

### 4.2 API para conectar tu sistema de clínicas veterinarias
> *"Haz la API para conectar la página con mi sistema veterinario: webhooks firmados y endpoints /api/v1 con
> clave de API."*

Qué incluiría:
- **Avisos automáticos (webhooks)**: cada pedido, cita o reclamo nuevo se envía al instante a tu sistema, con
  una firma secreta (HMAC) para que nadie pueda falsificarlo, y reintentos si tu sistema no responde.
- **Endpoints `/api/v1/...`** protegidos con una **clave de API**, para que tu sistema consulte o cambie el
  estado de pedidos y citas.
- Opcional: que la página muestre las **horas libres** reales que vienen de tu sistema.
- Si tu sistema atiende varias clínicas: un **id + secreto por clínica**.
- Habría que actualizar la **política de privacidad** (los datos pasan a tu sistema).

### 4.3 Más cosas editables desde el panel
> *"Haz editables desde el panel los nombres del menú, los botones fijos, las etiquetas de los formularios y
> los colores."*

---

## Paso 5 · Antes de lanzar (con o sin panel)

- [ ] Cambiar los **datos de muestra** en `src/contenido.json` (o en el panel): WhatsApp, teléfonos, correo,
      dirección, horario, precios, fundador, equipo, reseñas, RUC y razón social.
- [ ] Cambiar las **fotos de muestra** por fotos reales (ver [FOTOS.txt](FOTOS.txt)).
- [ ] Que un **abogado o contador** revise los términos y la política de privacidad (Ley 29733).
- [ ] Poner el **dominio real** en `sitio.url` (paso 1.4).
- [ ] Registrar la página en **Google Search Console** y **Google Business Profile**.

---

## Dónde está cada interruptor

```js
// src/ajustes.js
export const PANEL_ACTIVO = false   // true = panel /admin encendido (requiere paso 2)
export const LIBRO_ACTIVO = false   // true = Libro de Reclamaciones visible (paso 3)
```

Nada se borró: el código del panel está en `src/admin/`, `functions/`, `server/` y `schema.sql`, y el del libro
en `src/pages/LibroReclamaciones.jsx`.
