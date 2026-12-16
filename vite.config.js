import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          supabase: ['@supabase/supabase-js', '@tanstack/react-query'],
          charts: ['recharts'],
          pdf: ['jspdf', 'jspdf-autotable'],
        },
      },
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['chaudhary_logo.png', 'chaudhary_logo_new.png', 'chaudhary_slog.png', 'milk.png'],
      manifest: {
        name: 'Chaudhary Cattle Farm',
        short_name: 'Cattle Farm',
        description: 'Dairy & Cattle Farm Management System — Since 1985',
        theme_color: '#0099DB',
        background_color: '#F3F8FC',
        display: 'standalone',
        start_url: '/',
        icons: [
          {
            src: 'chaudhary_logo.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico}'],
      },
    }),
  ],
})
