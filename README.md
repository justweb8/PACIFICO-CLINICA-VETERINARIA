# Clínica Veterinaria Pacífico · Salud y cuidado animal (Jaén)

Sitio web oficial y tienda online de **Clínica Veterinaria Pacífico** en Jaén, Cajamarca, conectado con **KoraVet / VitalPet** (stock en vivo, pasarela Culqi / Izipay, packs de salud, rastreo con QR y boleta/factura electrónica SUNAT). React + Vite (`vite-react-ssg`) pre-renderizado para **Cloudflare Pages**.

- **Cómo usarlo y publicarlo:** [LEEME.md](LEEME.md)
- **Qué falta activar (Google, panel, libro de reclamaciones, API):** [ACTIVAR.md](ACTIVAR.md)
- **Panel de administración (apagado por ahora):** [PANEL.md](PANEL.md)

---

## Estado actual del proyecto (Contexto para retomar en cualquier chat)

- **Carpeta local:** `C:\Users\justw\.gemini\antigravity\scratch\clinica-pacifico-web`
- **Repositorio GitHub:** `https://github.com/justweb8/PACIFICO-CLINICA-VETERINARIA` (rama `main`)
- **Sitio desplegado en Cloudflare Pages:** `https://pacifico-clinica-veterinaria.pages.dev/` (despliegue automático en cada `git push origin main`; build `npm run build` → `dist`)

### Conexión actual con KoraVet / VitalPet (MODO PRUEBAS)
- Actualmente `src/ajustes.js` tiene `TIENDA_DEL_SISTEMA = true` conectado **temporalmente** a la clínica demo **`justweb8-gmail-com-5018`** (cuenta **`[5018] justweb8@gmail.com`** en KoraVet, usada para pruebas).
- La variable secreta **`SISTEMA_CLAVE_WEB`** ya está cargada en Cloudflare Pages (`production`) apuntando a esa misma cuenta demo `[5018]` y en local en `.dev.vars` (nunca guardar claves secretas ni `vpw_` en GitHub o este README).
- La cuenta real destino cuando la página salga al público es **Clínica Veterinaria Pacífico** (`pacificoveterinaria@gmail.com` en KoraVet).

---

## Qué ya funciona hasta el momento

1. **Identidad base de Clínica Pacífico (`src/contenido.json`):**
   - Logo completo (`P` con patita), paleta clara/turquesa, teléfono y WhatsApp (`939 857 490`), correo (`pacificoveterinaria@gmail.com`) y dirección (`Calle Marañón 320, parte alta (ex clínica municipal)`).
   - Fundador (**Dr. Elkin Pérez Olivos**, `CMVP 8274`, foto y biografía), **Misión** y **Visión**.
   - Sección **Ofertas** oculta (`OFERTAS_ACTIVO = false` en `src/ajustes.js`).
   - Servicios ya actualizados: **Consulta general** (`S/ 25`) y **Vacunación** (`S/ 45`).
2. **Tienda online conectada en vivo con KoraVet (`/tienda`, `/checkout`):**
   - Catálogo dinámico (`/api/catalogo`) y soporte multisede (`/api/sedes`), mostrando imágenes reales, stock disponible, agotados y descuentos web opcionales por producto.
   - Carrito con imágenes, validación máxima por stock disponible en la sede elegida, reserva temporal de stock (10 minutos) con minutero flotante en móvil.
   - Modalidad **Recoger en clínica** (gratis) y **Delivery en Jaén** (tarifas configurables por sede).
   - Pago online con **Culqi** e **Izipay** (probado en Sandbox con modal bloqueante de progreso y protección contra doble cobro).
   - Descuento automático de stock en Kardex, registro en caja por sede y llegada instantánea del pedido a **Ventas › Pedidos web** en KoraVet con alertas en tiempo real.
3. **Packs / Planes de salud online (`/planes`, `/checkout?pack=...`):**
   - Vitrina dinámica (`/api/packs`), compra con DNI y nombre/especie de mascota, activación automática o manual en 1 clic desde KoraVet y visualización en la tarjeta PWA del cliente.
4. **Boleta y Factura electrónica opcional + RENIEC / SUNAT + PDF (`/api/tienda/documento`, `/pedido`):**
   - Activado de forma opcional desde KoraVet (*Configuración › Tienda web y pasarelas de pago*).
   - **Boleta (`03`):** al digitar 8 dígitos de DNI autocompleta nombres desde RENIEC.
   - **Factura (`01`):** al digitar 11 dígitos de RUC autocompleta razón social y dirección fiscal desde SUNAT (y en Packs pide además el DNI del dueño para vincular la mascota).
   - Descarga de **Boleta / Factura / Comprobante en PDF** (`src/lib/comprobantePdf.js`) directo tras pagar y en **Sigue tu pedido** (`/pedido`) buscando por código (`PED-XXXXXX` / `PACK-XXXXXX` / `CITA-XXXXXX`) + celular, DNI o RUC, con QR y constancia/foto de entrega.
5. **Reserva de citas online sin cruces + adelanto configurable (`/agendar`):**
   - Conectado en vivo con *VetClick › Catálogo agendable* de KoraVet (`/api/tienda/citas-config`, `/api/tienda/citas-horarios`, `/api/tienda/reservar-cita`): muestra los servicios activos (**Consulta**, **Baño**, etc.), precio configurable por el dueño en KoraVet (incluso por tamaño/pelo) y modo de cobro (**Adelanto fijo ej. S/ 20**, **Pago 100%** o **Sin cobro online**).
   - Consulta horarios realmente libres bloqueando cruces contra citas existentes en **Agenda**, reservas del PWA/portal y separaciones temporales de 10 minutos (`booking_slot_holds`).
   - Tras pagar el adelanto en **Culqi / Izipay**, crea automáticamente la cita confirmada en **Agenda**, registra el anticipo/crédito a favor del cliente en **Ventas › Anticipos** (aplicable luego al saldo restante en clínica) y genera código **`CITA-XXXXXX`** con QR y comprobante PDF en `/pedido`.

---

## Qué falta para terminar y pasar a producción

1. **Terminar de editar datos reales de Clínica Veterinaria Pacífico en `src/contenido.json`:**
   - **11 servicios aún con datos demo:** revisar precios, *"Qué incluye"*, duraciones o quitar/ocultar los que no corresponda (*Desparasitación, Cirugía, Rayos X y ecografía, Laboratorio clínico, Limpieza dental, Dermatología, Medicina felina, Hospitalización, Urgencias 24 h, Baño y corte, Baño medicado*).
   - **Redes sociales, mapa y SEO:** reemplazar URLs demo de VetCan (`sitio.url`, Facebook/Instagram/TikTok de `redes`, `google.maps`, `otrosNombres` y coordenadas `geo`) por los reales de Clínica Pacífico.
   - **Equipo médico, cifras, horarios, instalaciones y reseñas:** reemplazar los 3 médicos de ejemplo (*Dra. Lucía Paredes, Dr. Andrés Quispe, Dra. Sofía Ramos*), revisar cifras (`12k+`, `4 médicos`, `24/7`), horario de atención, fotos reales de instalaciones/equipo y reseñas/consejos.
2. **Pulido visual en `/tienda`:**
   - Evitar que la etiqueta `Agotado` se superponga con la etiqueta `Destacado` / descuento en la esquina superior izquierda de la foto del producto cuando coinciden ambas.
3. **Paso final a producción real de Clínica Pacífico:**
   - Comprar y conectar su **dominio propio** en Cloudflare Pages (*Custom domains*) y actualizar `sitio.url` en `src/contenido.json`.
   - Configurar correo automático en **Resend** con ese dominio (`RESEND_API_KEY` y `RESEND_FROM` en **Cloudflare › Variables y secretos**).
   - En `src/ajustes.js`, cambiar `TIENDA_CODIGO` de `justweb8-gmail-com-5018` al código/slug real de Clínica Pacífico, actualizar `SISTEMA_CLAVE_WEB` en Cloudflare Pages y hacer `git push origin main`.
   - En la cuenta real de Clínica Pacífico dentro de KoraVet: subir sus productos/imágenes/stock/precios, configurar tarifas de delivery, cargar credenciales de **Culqi / Izipay en producción** y activar si desean el switch de Boleta/Factura electrónica web.

---

## Comandos rápidos

```bash
npm install
npm run dev      # servidor Vite local (sin Functions de Cloudflare)
npm run build    # genera dist/ (SSG 33 rutas + sitemap)
```

> **Si retomas este proyecto en un chat nuevo:** dile a la IA: *"Conéctate a `C:\Users\justw\.gemini\antigravity\scratch\clinica-pacifico-web` y lee el `README.md` para ver qué ya funciona, a qué cuenta está conectada actualmente y qué falta por editar/terminar."*
