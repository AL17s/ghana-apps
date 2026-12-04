import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const base = process.env.VITE_BASE ?? '/';

export default defineConfig({
  base,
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
        start_url: base,
        icons: [
          {
            src: `${base}icon.svg`,
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
        ],
      },
    }),
  ],
});
