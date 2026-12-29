import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';

export default defineConfig({
  // Relative base keeps the build portable: Vercel, Netlify, GitHub Pages,
  // or even opening `dist/index.html` from disk all work.
  base: './',
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    open: false,
  },
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
  },
});
