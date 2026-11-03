import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'QueueGH — Community Waiting Time & Queue Estimates',
        short_name: 'QueueGH',
        description: 'Community-powered waiting time estimates for hospitals, banks, DVLA, Passport, NIA, and utility service centres in Ghana.',
        theme_color: '#0F766E',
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
