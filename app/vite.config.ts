import { defineConfig } from 'vitest/config'
import { searchForWorkspaceRoot } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { copyFileSync } from 'fs'
import { resolve } from 'path'

// https://vite.dev/config/
export default defineConfig(({ isSsrBuild }) => ({
  plugins: isSsrBuild ? [react()] : [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['images/logos/*.png', 'robots.txt'],
      manifest: {
        name: 'King David Consulting LLC',
        short_name: 'KDCLLC',
        description: 'Expert AI & Software Consulting Services. Transform your business with cutting-edge AI solutions, cloud architecture, and custom software development.',
        theme_color: '#1e40af',
        background_color: '#ffffff',
        display: 'standalone',
        orientation: 'portrait',
        scope: '/',
        start_url: '/',
        icons: [
          {
            src: '/images/logos/icon192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: '/images/logos/icon512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: '/images/logos/icon512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,ico,png,svg,jpg,jpeg,webp}'],
        // Page illustrations load on demand; og-default.png is only fetched by link-preview crawlers.
        globIgnores: ['**/node_modules/**/*', 'images/og-default.png', 'images/roadmap-path.webp', 'images/contact-accent.webp', 'images/services/**'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-cache',
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 365 // 1 year
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'gstatic-fonts-cache',
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 365 // 1 year
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          },
          {
            urlPattern: /\.(?:png|jpg|jpeg|svg|gif|webp)$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'images-cache',
              expiration: {
                maxEntries: 60,
                maxAgeSeconds: 60 * 60 * 24 * 30 // 30 days
              }
            }
          }
        ],
        navigateFallback: null
      },
      devOptions: {
        enabled: true,
        type: 'module',
        suppressWarnings: true
      }
    }),
    {
      name: 'copy-staticwebapp-config',
      // Build-only: without this, closeBundle also fires during vitest runs
      // and writes into app/dist.
      apply: 'build',
      closeBundle() {
        copyFileSync(
          resolve(import.meta.dirname, '../staticwebapp.config.json'),
          resolve(import.meta.dirname, 'dist/staticwebapp.config.json')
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
    fs: {
      // Serve only app/'s workspace root plus the shared contact contract
      // (../api/src/shared). Anchored on import.meta.dirname so it holds from any cwd;
      // no `deny` key, so Vite's built-in deny defaults stay in force.
      allow: [searchForWorkspaceRoot(import.meta.dirname), resolve(import.meta.dirname, '../api/src/shared')],
    },
    watch: {
      // Workaround for Linux inotify watcher limits
      usePolling: true,
      interval: 100,
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    globals: true,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/**/*.test.{ts,tsx}',
        'src/test/**',
        'src/entry-server.tsx',
        'src/main.tsx',
        'src/**/*.d.ts',
      ],
      reporter: ['text-summary', 'html'],
    },
  },
}))
