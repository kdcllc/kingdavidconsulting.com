import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeAll, vi } from 'vitest';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

// Tests that import App directly get full pages on the first render. Imported in a hook, not at the top:
// page modules loaded by a setup file would be cached before a test file's vi.mock could apply to them.
beforeAll(async () => {
  const { preloadAllRoutes } = await import('../routeModules');
  await preloadAllRoutes();
});
