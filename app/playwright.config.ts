import { defineConfig, devices } from '@playwright/test';

// Local end-to-end run (not part of CI): `npm run e2e` builds the site, then serves it.
// Port 4318 is a fixed port not used by dev (5173), preview or serve:dist defaults (4173).
const PORT = 4318;
// The built blog, for the page-view spec (e2e/analytics-beacon.spec.ts).
const BLOG_PORT = 4319;

export default defineConfig({
  testDir: 'e2e',
  retries: 0,
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'off',
    // The PWA service worker would answer requests before page.route sees them.
    serviceWorkers: 'block',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: [
    {
      command: `npm run build && npm run serve:dist -- --port ${PORT}`,
      url: `http://localhost:${PORT}/agent-kit`,
      // Never reuse a running server: it could be serving a stale build.
      reuseExistingServer: false,
      // Covers the type check, both Vite builds and prerendering.
      timeout: 180_000,
    },
    {
      command: `npm --prefix ../blog run build && npm run serve:dist -- --dir ../blog/dist --port ${BLOG_PORT}`,
      url: `http://localhost:${BLOG_PORT}/`,
      reuseExistingServer: false,
      timeout: 180_000,
    },
  ],
});
