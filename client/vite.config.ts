import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, './src') },
  },
  build: {
    rolldownOptions: {
      output: {
        // Long-lived vendor chunks: app deploys don't invalidate library caches.
        codeSplitting: {
          groups: [
            { name: 'react', test: /[\\/]node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/ },
            { name: 'ui', test: /[\\/]node_modules[\\/](radix-ui|@radix-ui|cmdk|sonner|lucide-react|@floating-ui)[\\/]/ },
            { name: 'data', test: /[\\/]node_modules[\\/](@tanstack|axios|zod|react-hook-form|@hookform)[\\/]/ },
          ],
        },
      },
    },
  },
  server: {
    port: 5173,
    // The API runs on :3000. Proxying /api keeps the auth cookie first-party.
    // API_PROXY lets you point the dev app at another local API (default :3000).
    proxy: { '/api': process.env.API_PROXY ?? 'http://localhost:3000' },
  },
});
