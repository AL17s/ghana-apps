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
        name: 'RentRight GH — Ghana Rental & Tenancy Records',
        short_name: 'RentRight GH',
        description: 'Informational Ghanaian rental management platform for tenancies, dated rent coverage, maintenance requests, and expiry reminders.',
        theme_color: '#1E3A5F',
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
