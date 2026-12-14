import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// Configuración principal de Vite para SplitWallet
// - React para la UI
// - Tailwind CSS para los estilos
// - VitePWA para convertir la app en una Progressive Web App instalable
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'icons/*.png', 'icons/icono.svg', 'robots.txt'],
      
      // Manifiesto de la PWA — es lo que el navegador lee para saber
      // cómo instalar la app y cómo mostrarla
      manifest: {
        name: 'SplitWallet — Gastos y cuentas compartidas',
        short_name: 'SplitWallet',
        description: 'Controla tus gastos, presupuestos y huchas, y divide cuentas con amigos sin líos.',
        lang: 'es',
        theme_color: '#16193A',
        background_color: '#F2F4F8',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        scope: '/',
        id: '/',
        categories: ['finance', 'productivity', 'lifestyle'],
        icons: [
          { src: '/icons/icon-192x192.png?v=2', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512x512.png?v=2', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-maskable-512x512.png?v=2', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        // Accesos directos al mantener pulsado el icono (Android)
        shortcuts: [
          { name: 'Nuevo gasto', short_name: 'Gasto', url: '/?accion=gasto', icons: [{ src: '/icons/icon-192x192.png?v=2', sizes: '192x192' }] },
          { name: 'Nuevo ingreso', short_name: 'Ingreso', url: '/?accion=ingreso', icons: [{ src: '/icons/icon-192x192.png?v=2', sizes: '192x192' }] },
          { name: 'Gasto compartido', short_name: 'Compartido', url: '/?accion=grupo', icons: [{ src: '/icons/icon-192x192.png?v=2', sizes: '192x192' }] },
        ],
      },

      injectManifest: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
      },
    }),
  ],
})
