import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { copyFileSync } from 'fs'
import { resolve } from 'path'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    {
      name: 'copy-staticwebapp-config',
      closeBundle() {
        copyFileSync(
          resolve(__dirname, '../staticwebapp.config.json'),
          resolve(__dirname, 'dist/staticwebapp.config.json')
        )
      }
    }
  ],
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: undefined,
      },
    },
  },
  base: '/',
  server: {
    port: 5173,
    strictPort: false,
    watch: {
      // Workaround for Linux inotify watcher limits
      usePolling: true,
      interval: 100,
    },
  },
})
