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
        name: 'SusuManager Ghana — Non-Custodial Group Ledger',
        short_name: 'SusuManager GH',
        description: 'Append-only record keeping for Ghanaian susu, welfare associations, and rotating savings',
        theme_color: '#7c2d12',
        background_color: '#fafaf9',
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
