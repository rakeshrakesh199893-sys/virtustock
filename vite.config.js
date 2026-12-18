import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { attachMarketRoutes } from './marketApi.js';

export default defineConfig({
  base: './',
  plugins: [
    react(),
    {
      name: 'virtustock-market-api',
      configureServer(server) {
        server.middlewares.use(attachMarketRoutes());
      },
    },
  ],
  server: {
    port: 5173,
    strictPort: false,
  },
});
