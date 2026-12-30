import { configDefaults, defineConfig } from 'vitest/config';
import { searchForWorkspaceRoot } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { copyFileSync } from 'fs';
import { resolve } from 'path';
import { SITE_SHORT_NAME } from './src/site/routes.ts';

// .test.ts files that need the DOM (matched by the jsdom project instead of node).
const DOM_TEST_TS: string[] = ['src/site/generators.test.ts', 'src/site/site.test.ts'];

// https://vite.dev/config/
export default defineConfig(({ isSsrBuild }) => ({
  plugins: isSsrBuild
    ? [react()]
    : [
        react(),
        VitePWA({
          registerType: 'autoUpdate',
          includeAssets: ['images/logos/*.png', 'robots.txt'],
          manifest: {
            name: 'King David Consulting LLC',
            short_name: SITE_SHORT_NAME,
            description:
              'Senior Azure and AI engineers who embed with your team and ship production systems in .NET, Python, Rust and TypeScript.',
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
                purpose: 'any',
              },
              {
                src: '/images/logos/icon512x512.png',
                sizes: '512x512',
                type: 'image/png',
                purpose: 'any',
              },
              {
                src: '/images/logos/icon512x512.png',
                sizes: '512x512',
                type: 'image/png',
                purpose: 'maskable',
              },
            ],
          },
          workbox: {
            globPatterns: ['**/*.{js,css,ico,png,svg,jpg,jpeg,webp}'],
            // Page illustrations load on demand; og-default.png is only fetched by link-preview crawlers.
            globIgnores: [
              '**/node_modules/**/*',
              'images/og-default.png',
              'images/og/**',
              'images/roadmap-path.webp',
              'images/contact-accent.webp',
              'images/services/**',
              'assets/AdminPage-*',
            ],
            runtimeCaching: [
              {
                urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
                handler: 'CacheFirst',
                options: {
                  cacheName: 'google-fonts-cache',
                  expiration: {
                    maxEntries: 10,
                    maxAgeSeconds: 60 * 60 * 24 * 365, // 1 year
                  },
                  cacheableResponse: {
                    statuses: [0, 200],
                  },
                },
              },
              {
                urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
                handler: 'CacheFirst',
                options: {
                  cacheName: 'gstatic-fonts-cache',
                  expiration: {
                    maxEntries: 10,
                    maxAgeSeconds: 60 * 60 * 24 * 365, // 1 year
                  },
                  cacheableResponse: {
                    statuses: [0, 200],
                  },
                },
              },
              {
                urlPattern: /\.(?:png|jpg|jpeg|svg|gif|webp)$/,
                handler: 'CacheFirst',
                options: {
                  cacheName: 'images-cache',
                  expiration: {
                    maxEntries: 60,
                    maxAgeSeconds: 60 * 60 * 24 * 30, // 30 days
                  },
                },
              },
            ],
            navigateFallback: null,
          },
          devOptions: {
            enabled: true,
            type: 'module',
            suppressWarnings: true,
          },
        }),
        {
          name: 'copy-staticwebapp-config',
          // Build-only: without this, closeBundle also fires during vitest runs
          // and writes into app/dist.
          apply: 'build',
          closeBundle() {
            copyFileSync(
              resolve(import.meta.dirname, '../staticwebapp.config.json'),
              resolve(import.meta.dirname, 'dist/staticwebapp.config.json'),
            );
          },
        },
      ],
  build: {
    outDir: 'dist',
    sourcemap: false,
    // One stylesheet per page instead of one render-blocking link per shared chunk.
    cssCodeSplit: false,
    // Vite joins that stylesheet chunk by chunk, so CSS that lands in a shared chunk would precede the base
    // rules it overrides. One group for all CSS keeps the import order of main.tsx and App.tsx as the cascade.
    rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'styles', test: /\.css$/ }] } } },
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
    globals: true,
    // Non-DOM .test.ts files run in node; .test.tsx files and DOM-dependent
    // .test.ts files (listed explicitly below) run in jsdom.
    projects: [
      {
        extends: true,
        test: {
          name: 'dom',
          environment: 'jsdom',
          setupFiles: './src/test/setup.ts',
          include: ['src/**/*.test.tsx', ...DOM_TEST_TS],
        },
      },
      {
        extends: true,
        test: {
          name: 'node',
          environment: 'node',
          restoreMocks: true,
          unstubGlobals: true,
          include: ['src/**/*.test.ts'],
          exclude: [...configDefaults.exclude, ...DOM_TEST_TS],
        },
      },
    ],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**', 'src/entry-server.tsx', 'src/main.tsx', 'src/**/*.d.ts'],
      reporter: ['text-summary', 'html'],
      thresholds: { statements: 94, branches: 84, functions: 95, lines: 95 },
    },
  },
}));
