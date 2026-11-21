import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

// NOTE: Vite cannot handle a '#' anywhere in the project path (e.g. "E:\C#\...").
// Use run_frontend.bat, which maps the project to a clean drive letter via `subst`.
export default defineConfig({
  plugins: [react()],
  resolve: {
    // Keep the subst/junction path instead of resolving back to the real "C#" path.
    preserveSymlinks: true,
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
    },
  },
});
