import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';

// base — путь на GitHub Pages: https://<user>.github.io/schedule-web/
export default defineConfig({
  base: '/schedule-web/',
  plugins: [
    preact(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['pets/*.svg', 'icon-180.png'],
      manifest: {
        name: 'Расписание',
        short_name: 'Расписание',
        description: 'Распорядок дня без серверов: данные только на этом устройстве.',
        lang: 'ru',
        display: 'standalone',
        background_color: '#f6f6f9',
        theme_color: '#5b6abf',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png}'] },
    }),
  ],
  test: { include: ['tests/**/*.test.ts'] },
});
