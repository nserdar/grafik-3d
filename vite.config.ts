/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages proje sayfası /<repo>/ altında yayınlanır.
// Depo adı farklıysa burayı değiştirin (ya da BASE_PATH ortam değişkeniyle verin).
const BASE = process.env.BASE_PATH ?? '/grafik-3d/';

/** Büyük kütüphaneler ayrı dosyalarda: uygulama güncellenince yeniden indirilmezler. */
function vendorChunk(id: string): string | undefined {
  if (!id.includes('node_modules')) return undefined;
  if (id.includes('/three/')) return 'three';
  if (id.includes('/mathlive/')) return 'mathlive';
  if (id.includes('/mathjs/') || id.includes('/decimal.js/') || id.includes('/fraction.js/')) {
    return 'mathjs';
  }
  if (id.includes('/react') || id.includes('/scheduler/')) return 'react';
  // Video kodlayıcı yalnızca kayıt başlarken (dinamik import) yüklenir.
  if (id.includes('/mediabunny/')) return 'mediabunny';
  return 'vendor';
}

/**
 * Önizleme görselinin adresi: bağlantı önizlemeleri tam adres ister. Yayında SITE_URL
 * (deploy.yml verir) kullanılır; yoksa yayın yolu (göreli, yerel deneme için).
 */
function siteUrl(base: string) {
  return {
    name: 'site-url',
    transformIndexHtml: (html: string) => html.replaceAll('__SITE__', process.env.SITE_URL ?? base),
  };
}

// Geliştirmede kökte; derleme ve önizlemede (vite preview) yayındaki yolda.
export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? BASE : '/',
  plugins: [
    react(),
    siteUrl(command === 'build' || isPreview ? BASE : '/'),
    VitePWA({
      registerType: 'autoUpdate',
      // Simgeler ve yazı tipleri zaten globPatterns ile önbelleğe giriyor; ikinci kez ekleme.
      includeManifestIcons: false,
      manifest: {
        name: 'Grafik 3D',
        short_name: 'Grafik 3D',
        description: '3D matematik ve fizik görselleştirme: yüzeyler, eğriler, parametreler.',
        lang: 'tr',
        theme_color: '#17171c',
        background_color: '#141417',
        display: 'standalone',
        start_url: '.',
        scope: '.',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Çevrimdışı çalışsın: uygulama, worker ve MathLive yazı tipleri önbellekte.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        // Önizleme görseli yalnızca paylaşım sitelerinin içindir: önbelleğe girmez.
        // Gelişmiş CAS işçisi (Compute Engine, ~6 MB) isteğe bağlıdır: herkese baştan
        // indirilmez, ilk kullanımda önbelleğe alınır (aşağıda), sonra çevrimdışı da çalışır.
        globIgnores: ['**/og-image.png', '**/cas.worker-*.js'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: /\/assets\/cas\.worker-[\w-]+\.js$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'cas-worker',
              // Dosya adı içerik özetini taşır: yeni sürüm yeni ad, eskisi bir süre sonra silinir
              expiration: { maxEntries: 2 },
            },
          },
        ],
        // Paylaşılan bağlantılar #s=… kullanır; sunucu tarafında yönlendirme gerekmez.
        navigateFallback: 'index.html',
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: { manualChunks: vendorChunk },
    },
    // three.js ve MathLive tek başına büyük; parçalar ayrı önbelleklendiği için sorun değil.
    chunkSizeWarningLimit: 1200,
  },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
}));
