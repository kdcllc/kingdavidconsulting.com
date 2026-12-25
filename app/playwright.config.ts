import { defineConfig, devices } from '@playwright/test';

// Local end-to-end run against the built site: `npm run build && npm run e2e` (not part of CI).
// Port 4318 is a fixed port not used by dev (5173), preview or serve:dist defaults (4173).
const PORT = 4318;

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
  webServer: {
    command: `npm run serve:dist -- --port ${PORT}`,
    url: `http://localhost:${PORT}/agent-kit`,
    reuseExistingServer: !process.env.CI,
  },
});
