import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// Multi-page Vite: setiap file .html di root frontend menjadi entry point.
export default defineConfig({
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
    strictPort: true,
  },
  build: {
    rollupOptions: {
      input: {
        index: resolve(import.meta.dirname, 'index.html'),
        login: resolve(import.meta.dirname, 'login.html'),
        register: resolve(import.meta.dirname, 'register.html'),
        creatorStudio: resolve(import.meta.dirname, 'creator-studio.html'),
      },
    },
  },
});
