import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // En desarrollo, /api y /media van al servidor local del panel (npm run panel, puerto 8788).
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:8788', '/media': 'http://localhost:8788' },
  },
  build: { sourcemap: false },
  ssgOptions: {
    entry: 'src/main.jsx',
    script: 'async',
    // ofertas.html → Cloudflare Pages lo sirve en /ofertas sin redirección (URLs canónicas limpias).
    dirStyle: 'flat',
    formatting: 'none',
    // La ruta comodín no se pre-renderiza; /404 sí, para la página de error de Cloudflare.
    includedRoutes: (paths) => paths.filter((p) => !p.includes('*')),
  },
})
