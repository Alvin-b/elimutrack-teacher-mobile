import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * The teacher API and its session cookie live on the existing school Worker.
 * In development we proxy /api through this origin so the browser treats the
 * session cookie as first-party. For a separately hosted build, set
 * VITE_API_BASE to the Worker origin (see README).
 */
const API_TARGET =
  process.env.VITE_API_PROXY ||
  'https://site-4457d1964dd64e19ba7fec208a2066ee.freebuff.page';

export default defineConfig(({ command }) => ({
  // Babel-powered Fast Refresh is only needed while serving. Production JSX is
  // compiled by esbuild, which keeps mobile builds quick and predictable.
  plugins: command === 'serve' ? [react()] : [],
  server: {
    port: 5174,
    strictPort: true,
    proxy: {
      '/api': {
        target: API_TARGET,
        changeOrigin: true,
        secure: true,
        // The Worker's CSRF guard compares Origin with APP_ORIGIN. The browser
        // talks to localhost during development, so rewrite it to the school
        // origin the Worker already trusts. The cookie stays first-party here.
        headers: { Origin: API_TARGET },
      },
      '/cbc-curriculum.json': {
        target: 'https://site-4457d1964dd64e19ba7fec208a2066ee.freebuff.page',
        changeOrigin: true,
        secure: true,
      },
    },
  },
  build: {
    target: 'es2020',
    cssCodeSplit: true,
  },
}));
