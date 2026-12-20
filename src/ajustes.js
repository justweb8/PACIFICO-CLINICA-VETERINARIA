// Interruptor del panel de administración (/admin).
// false: el panel está apagado. No existe /admin, la página no consulta la base de datos
//        y el Libro de Reclamaciones se envía a la clínica por WhatsApp o correo.
// true:  el panel está encendido (requiere Cloudflare D1 y R2; ver PANEL.md, "Activar el panel").
export const PANEL_ACTIVO = false

// Interruptor del Libro de Reclamaciones virtual (/libro-de-reclamaciones).
// false: la página no existe (da 404) y no aparece en el pie, en Términos ni en el sitemap.
//        Hoy la tienda solo arma el pedido y lo deriva a WhatsApp (no se paga en la web).
// true:  vuelve a aparecer. Revisa también el texto "Reclamos" de los términos en contenido.json.
export const LIBRO_ACTIVO = false

// Interruptor de la sección Ofertas (/ofertas y bloque en portada).
// false: oculta Ofertas del menú, portada, pie y rutas públicas.
// true:  vuelve a mostrar la sección Ofertas.
export const OFERTAS_ACTIVO = false

// Conexión opcional con la tienda de KoraVet (/api/catalogo en Cloudflare Pages).
// false: usa los productos escritos en src/contenido.json.
// true:  lee en vivo los productos, precios, descuentos web y stock desde KoraVet.
export const TIENDA_DEL_SISTEMA = false
export const TIENDA_CODIGO = ''
export const SISTEMA_URL = 'https://jzizoibjocxuxxascdjt.supabase.co'
export const SISTEMA_CLAVE = 'sb_publishable_mbK-2DSon6Zd0Nk_rtEf9w_QQhB2QHu'
