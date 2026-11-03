import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'FixMyArea Ghana — Civic Infrastructure Reporting',
        short_name: 'FixMyArea GH',
        description: 'Report potholes, broken streetlights, blocked drains, overflowing waste, and water leaks across Ghana MMDAs.',
        theme_color: '#B45309',
        background_color: '#F8FAFC',
        display: 'standalone',
        start_url: '/',
        icons: [
          {
            src: '/icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
        ],
      },
    }),
  ],
});
