import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// envDir: lê o .env da raiz do repositório (seção "SITE").
export default defineConfig({
  plugins: [react(), tailwindcss()],
  envDir: '../../',
  build: { sourcemap: false },
});
