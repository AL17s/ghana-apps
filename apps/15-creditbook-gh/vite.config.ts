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
        name: 'CreditBook GH — Digital Debt Ledger',
        short_name: 'CreditBook GH',
        description: 'Append-only customer credit and repayment ledger for Ghanaian small businesses',
        theme_color: '#0b6b3a',
        background_color: '#f8faf8',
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
