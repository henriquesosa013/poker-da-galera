import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// O cliente fica em client/ e o build vai para dist/, que o servidor Express serve em producao.
// Em desenvolvimento, o Vite (porta 5173) repassa o Socket.IO para o servidor (porta 3001).
export default defineConfig({
  root: 'client',
  plugins: [react()],
  build: {
    outDir: '../dist',
    emptyOutDir: true,
  },
  server: {
    port: 5173,
    proxy: {
      '/socket.io': { target: 'http://localhost:3001', ws: true },
      '/health': 'http://localhost:3001',
      '/api': 'http://localhost:3001',
    },
  },
});
