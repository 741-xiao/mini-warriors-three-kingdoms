import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { version } from './package.json';
import settings from './更新设置.json';

export default defineConfig({
  define: {
    __GAME_VERSION__: JSON.stringify(version),
    __GAME_UPDATE_URL__: JSON.stringify(settings.url),
  },
  plugins: [react()],
  build: {
    rollupOptions: {
      output: { manualChunks: { react: ['react', 'react-dom/client'] } },
    },
  },
  server: {
    port: 5173,
    open: false,
  },
});
