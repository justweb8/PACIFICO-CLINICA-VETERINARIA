# Panel de administración (`/admin`)

Desde el panel el dueño edita **todo** el contenido de la página: datos de la clínica, WhatsApp, teléfonos,
horario, redes, logos, portada (incluida la mascota), fundador, misión/visión/valores, equipo, servicios
(con sus detalles), ofertas y la fecha en que terminan, planes, tienda, reseñas y estrellas, preguntas
frecuentes, textos de cada página, términos, privacidad y datos para el Libro de Reclamaciones.
También ve y responde los **reclamos**, y puede volver a una **versión anterior** si algo sale mal.

## Estado actual: APAGADO

Por ahora el panel está apagado (decisión del dueño). Mientras esté así:

- `/admin` no existe (muestra la página 404) y la página no consulta ninguna base de datos.
- El contenido se cambia editando `src/contenido.json` y volviendo a publicar.
- El **Libro de Reclamaciones** genera el código y la constancia en el navegador y el cliente lo envía a la
  clínica por **WhatsApp** (se abre solo) o por correo. Revisa esos mensajes: la ley exige responder en 15 días hábiles.
- Para publicar en Cloudflare **no hace falta** crear D1 ni R2.

> **Libro de Reclamaciones virtual:** también está apagado (`LIBRO_ACTIVO = false` en `src/ajustes.js`), porque
> la tienda no cobra en la web. Para mostrarlo de nuevo, cámbialo a `true` y vuelve a mencionarlo en el texto
> "Reclamos" de los términos (`src/contenido.json`).

### Activar el panel

1. En `src/ajustes.js` cambia `PANEL_ACTIVO = false` por `PANEL_ACTIVO = true`.
2. En `wrangler.toml` quita el `# ` del inicio de las líneas de `[[d1_databases]]` y `[[r2_buckets]]`.
3. Para probarlo en tu PC: `npm run panel:db` y `npm run panel` (ver abajo). Para publicarlo: sigue
   "Conectar con Cloudflare" (paso 2 en adelante) y pon el `database_id` real.

Todo el código del panel sigue en el proyecto (`src/admin/`, `functions/`, `server/`, `schema.sql`); no se borró nada.

## Cómo funciona

| Pieza | Qué hace | Servicio de Cloudflare (gratis) |
|---|---|---|
| `functions/` | Login, guardar contenido, subir fotos, historial, reclamos | Pages Functions |
| `schema.sql` | Tablas: contenido, versiones, usuarios, sesiones, reclamos | D1 (base de datos) |
| Fotos subidas | Se reducen y pasan a WebP en el navegador antes de subir | R2 (almacenamiento) |
| `src/contenido.json` | Contenido con el que se construye el HTML (Google) | — |

Cuando el dueño pulsa **Guardar y publicar**, el cambio se ve en la página **al instante** (la página pide la
versión más nueva al abrirse). Si configuras el *Deploy Hook* (paso 6), además se reconstruye el HTML en 1–2
minutos para que Google también vea los cambios.

## Probar en tu PC (sin cuenta de Cloudflare)

```bash
npm run panel:db   # solo la primera vez: crea la base de datos local
npm run panel      # construye la página y abre http://localhost:8788
```

- Página: http://localhost:8788 — Panel: http://localhost:8788/admin
- La primera vez entra con **“¿Primera vez o olvidaste tu contraseña?”** y usa el código y el correo de
  prueba de `.dev.vars` (ahí también está la contraseña de prueba sugerida).
- Todo lo de prueba vive en `.wrangler/` y **no se sube** a GitHub ni a Cloudflare.
- `npm run dev` (puerto 5173) sigue funcionando para editar el diseño; si `npm run panel` está abierto,
  también usa sus datos.

## Conectar con Cloudflare (cuando crees la cuenta)

Necesitas Node 22 y la cuenta de Cloudflare. En la carpeta del proyecto:

1. **Inicia sesión** (abre el navegador):
   ```bash
   npx wrangler login
   ```
2. **Crea la base de datos** y copia el `database_id` que aparece en `wrangler.toml`:
   ```bash
   npx wrangler d1 create vetcan
   npx wrangler d1 execute vetcan --remote --file=schema.sql
   ```
3. **Crea el almacenamiento de fotos** (en el panel de Cloudflare activa R2 una vez; pide tarjeta pero los
   primeros 10 GB son gratis):
   ```bash
   npx wrangler r2 bucket create vetcan-media
   ```
4. **Sube el proyecto a GitHub** y en Cloudflare: *Workers & Pages → Create → Pages → Connect to Git*.
   - Build command: `npm run build` · Output: `dist` · Variable `NODE_VERSION` = `22`
   - Cloudflare lee `wrangler.toml` y conecta solo la base de datos (`DB`) y las fotos (`MEDIA`).
5. **Variables secretas** (Settings → Variables and Secrets, tipo *Secret*):
   - `ADMIN_EMAIL` = el correo del dueño
   - `ADMIN_SETUP_TOKEN` = un código largo y aleatorio (genera uno con
     `node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"`).
     Dáselo al dueño por un medio privado. Con él crea su contraseña en `/admin`, y también le sirve
     para cambiarla si la olvida.
6. **(Recomendado) Deploy Hook**, para que Google vea los cambios:
   - Settings → Builds → *Deploy hooks* → crea uno y guarda la URL como secreto `DEPLOY_HOOK_URL`.
   - Agrega la variable `CONTENIDO_URL` = `https://tudominio/api/contenido` (el build trae el contenido
     del panel antes de construir).
7. Vuelve a desplegar (*Retry deployment*). Entra a `https://tudominio/admin` → “¿Primera vez…?”.

## Seguridad incluida

- Sin registro abierto: la única cuenta se crea con el código secreto y el correo autorizado.
- Contraseñas con PBKDF2-SHA256 (100 000 iteraciones) y sal única; nunca se guardan en texto.
- Sesión en cookie `HttpOnly`, `Secure`, `SameSite=Strict` de 8 horas; se puede cerrar desde “Mi cuenta”.
- Protección CSRF (se exige el mismo origen en todo lo que cambia datos).
- Límite de intentos: 5 por correo y 10 por IP cada 15 minutos; activación 5 por hora; reclamos 5 por hora.
- El servidor valida la forma del contenido antes de guardarlo, así un error no rompe la página.
- Las fotos se revisan por su firma real (JPG, PNG o WebP, máximo 5 MB); no se aceptan SVG ni otros archivos.
- `/admin` y `/api/` están fuera de Google (`robots.txt` y `noindex`).

## Pendientes legales

- El Libro de Reclamaciones guarda cada reclamo con su código y fecha, y muestra el plazo de 15 días hábiles.
  La ley pide enviar una copia al correo del cliente: hoy se imprime o guarda la constancia en pantalla.
  Para enviarla por correo automáticamente hace falta un servicio de correo (por ejemplo Resend), que se
  puede agregar después.
- Los textos de términos y privacidad son un punto de partida: que los revise un abogado o contador.
