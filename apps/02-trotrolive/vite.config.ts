import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import path from 'node:path';

const base = process.env.VITE_BASE ?? '/';

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'TrotroLive — Ghana Trotro Routes & Fares',
        short_name: 'TrotroLive',
        description: 'Static corridor route finder, transfer planner, effective fares, and community road reports for Ghana commuters',
        theme_color: '#0f4c81',
        background_color: '#f8fafc',
        display: 'standalone',
        start_url: base,
        scope: base,
        icons: [
          {
            src: 'icon.svg',
            sizes: '192x192 512x512',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      '@ghana-apps/core/styles.css': path.resolve(__dirname, '../../packages/ghana-core/src/ui.css'),
      '@ghana-apps/core': path.resolve(__dirname, '../../packages/ghana-core/src/index.ts'),
    },
  },
});
