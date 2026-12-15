import { fileURLToPath, URL } from 'node:url';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    // Relative base keeps the build portable: Vercel, Netlify, GitHub Pages,
    // or even opening `dist/index.html` from disk all work.
    base: './',
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      host: true,
      // Allow Cloudflare quick-tunnel hostnames (URL changes per run).
      allowedHosts: true,
      port: 5173,
      open: false,
      proxy: {
        // Optional AI track: lets the browser reach a local API-compatible
        // gateway (local-gateway) without CORS. The base game never calls it.
        // Set LOCAL_GATEWAY_URL in `.env.local` to point at your gateway.
        '/llm': {
          target: env.LOCAL_GATEWAY_URL || 'http://localhost:3001',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/llm/, ''),
        },
      },
    },
    build: {
      target: 'es2022',
      assetsInlineLimit: 0,
    },
  };
});
