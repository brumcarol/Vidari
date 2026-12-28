/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { fileURLToPath, URL } from 'node:url'
import { readFileSync } from 'node:fs'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf-8')) as { version: string }

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(pkg.version), __BUILD_DATE__: JSON.stringify(new Date().toISOString()) },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'VIDARI',
        short_name: 'VIDARI',
        description: 'Sistema pessoal de organização da vida.',
        lang: 'pt-BR',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'any',
        background_color: '#efedf5',
        theme_color: '#efedf5',
        // atalhos ao segurar o ícone e “Compartilhar para o Vidari” (28/12): quem trata é o OpenFromIcon
        shortcuts: [
          { name: 'Anotar um gasto', short_name: 'Gasto', url: '/?abrir=gasto', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
          { name: 'Como estou', url: '/?abrir=humor', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
          { name: 'Hábitos', url: '/habitos', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
          { name: 'Escrever do meu jeito', short_name: 'Anotar', url: '/?abrir=anotar', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
        ],
        share_target: { action: '/', method: 'GET', enctype: 'application/x-www-form-urlencoded', params: { title: 'titulo', text: 'texto', url: 'link' } },
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Fontes ficam fora do pré-cache (são muitas opções) e entram no cache quando usadas.
        globPatterns: ['**/*.{js,css,html,svg,png}'],
        // avisos no celular (28/12): o que mostrar quando chega um e o que abrir no toque
        importScripts: ['/push.js'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        // o arquivo principal passou de 2 MB (14/12, Beleza): o limite do pré-cache sobe para 3 MB (ver DECISOES D156)
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        // Dados nunca são cacheados pelo service worker: o VIDARI é online-first.
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.destination === 'font',
            handler: 'CacheFirst',
            options: { cacheName: 'vidari-fonts', expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 365 } },
          },
          {
            // sons de ambiente: baixam só quando ela liga o som e depois ficam guardados (tocam sem internet)
            urlPattern: ({ url }) => url.pathname.startsWith('/sons/'),
            handler: 'CacheFirst',
            options: { cacheName: 'vidari-sons', expiration: { maxEntries: 260, maxAgeSeconds: 60 * 60 * 24 * 365 } },
          },
        ],
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          router: ['@tanstack/react-router', '@tanstack/react-query'],
          supabase: ['@supabase/supabase-js'],
          ui: ['@radix-ui/react-dialog', 'lucide-react', 'zod', 'zustand', 'date-fns'],
        },
      },
    },
  },
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    css: false,
  },
})
