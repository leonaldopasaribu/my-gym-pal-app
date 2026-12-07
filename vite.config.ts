import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { componentTagger } from 'lovable-tagger';
import { VitePWA } from 'vite-plugin-pwa';

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: '::',
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [
    react(),
    mode === 'development' && componentTagger(),
    VitePWA({
      // Switch to injectManifest so we can use our custom sw.ts
      // with full notification scheduling + workbox caching
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',

      registerType: 'autoUpdate',
      devOptions: {
        enabled: false,
        type: 'module',
      },
      includeAssets: [
        'apple-touch-icon.png',
        'favicon.ico',
        'favicon.svg',
        'robots.txt',
      ],
      manifest: {
        name: 'My Gym Pal',
        short_name: 'My Gym Pal',
        description:
          'Track sets, reps, weight & progressive overload. Crush PRs.',
        theme_color: '#0e0e0e',
        background_color: '#0e0e0e',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        scope: '/',
        icons: [
          { src: '/pwa-192.png?v=3', sizes: '192x192', type: 'image/png' },
          { src: '/pwa-512.png?v=3', sizes: '512x512', type: 'image/png' },
          {
            src: '/pwa-maskable-512.png?v=3',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      // injectManifest mode: workbox config only for the precache manifest injection
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
      },
    }),
  ].filter(Boolean),
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
    dedupe: [
      'react',
      'react-dom',
      'react/jsx-runtime',
      'react/jsx-dev-runtime',
      '@tanstack/react-query',
      '@tanstack/query-core',
    ],
  },
}));
