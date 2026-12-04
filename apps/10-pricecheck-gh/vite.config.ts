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
        name: 'PriceCheck GH — Transparent Ghana Market & Retail Prices',
        short_name: 'PriceCheck GH',
        description: 'Ghanaian price comparison platform with transparent medians, sample sizes, date ranges, and outlier protection.',
        theme_color: '#b45309',
        background_color: '#fffbeb',
        display: 'standalone',
        start_url: base,
        icons: [
          {
            src: `${base}icon.svg`,
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable'
          }
        ]
      }
    })
  ]
});
