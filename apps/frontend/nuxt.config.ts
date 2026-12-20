import surfaceStyles from './build/surface-styles';

export default defineNuxtConfig({
  compatibilityDate: '2025-10-01',
  ssr: false,
  devtools: { enabled: false },
  modules: ['@pinia/nuxt'],
  typescript: { strict: true },
  css: ['~/assets/fonts/site.css'],
  app: {
    head: {
      htmlAttrs: { lang: 'en' },
    },
  },
  runtimeConfig: { public: { apiBase: '/api/v1' } },
  vite: { css: { postcss: { plugins: [surfaceStyles()] } } },
  hooks: {
    'build:manifest'(manifest) {
      // All routes share one SPA document. Keep entry modulepreloads, but
      // defer other layouts and page chunks until their routes are visited.
      for (const resource of Object.values(manifest)) {
        resource.prefetch = false;
      }
    },
  },
  nitro: {
    compressPublicAssets: { gzip: true, brotli: false },
    prerender: { routes: ['/'], crawlLinks: false },
    devProxy: {
      '/api/': { target: 'http://127.0.0.1:3000/api/', changeOrigin: true },
    },
  },
});
