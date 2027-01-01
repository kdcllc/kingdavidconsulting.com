// @vitest-environment jsdom
// What src/main.tsx does once at load (task 01 and task 06 evaluation notes).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { captureAttribution } from './attribution';

const mocks = vi.hoisted(() => ({
  init: vi.fn(),
  setTag: vi.fn(),
  preloadRoute: vi.fn<(path: string) => Promise<void>>(),
  hydrateRoot: vi.fn(),
  createRoot: vi.fn(() => ({ render: vi.fn() })),
}));

vi.mock('../site/routes', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../site/routes')>();
  return { ...actual, isAdminPath: vi.fn(actual.isAdminPath) };
});
vi.mock('@microsoft/clarity', () => ({ default: { init: mocks.init, setTag: mocks.setTag } }));
vi.mock('virtual:pwa-register', () => ({ registerSW: vi.fn(() => vi.fn()) }));
vi.mock('react-dom/client', () => ({ createRoot: mocks.createRoot, hydrateRoot: mocks.hydrateRoot }));
vi.mock('../App.tsx', () => ({ default: () => null }));
vi.mock('../routeModules', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../routeModules')>()),
  preloadRoute: mocks.preloadRoute,
}));
vi.mock('./attribution', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./attribution')>();
  return { ...actual, captureAttribution: vi.fn(actual.captureAttribution) };
});

// pushState cannot change the host, so ask jsdom to. Clarity only runs on a production host.
const setOrigin = (origin: string) =>
  (globalThis as unknown as { jsdom: { reconfigure(options: { url: string }): void } }).jsdom.reconfigure({
    url: `${origin}/`,
  });
const onProductionHost = () => setOrigin('https://kingdavidconsulting.com');

const boot = async (url: string) => {
  window.history.pushState({}, '', url);
  await import('../main');
};

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  setOrigin('http://localhost:3000');
  mocks.preloadRoute.mockResolvedValue(undefined);
  window.sessionStorage.clear();
  document.body.innerHTML = '<div id="root"><h1>Prerendered</h1></div>';
});

afterEach(() => {
  document.body.innerHTML = '';
});

// vi.resetModules() gives main.tsx a fresh attribution module, so read the mock it actually imported.
const captured = async () => vi.mocked((await import('./attribution')).captureAttribution);

describe('main.tsx boot', () => {
  it('captures attribution once on a public path and tags source and campaign', async () => {
    onProductionHost();
    await boot('/pricing?utm_source=nuget&utm_campaign=cron');
    expect(await captured()).toHaveBeenCalledTimes(1);
    expect(mocks.init).toHaveBeenCalledTimes(1);
    expect(mocks.setTag.mock.calls).toEqual([
      ['utm_source', 'nuget'],
      ['utm_campaign', 'cron'],
    ]);
  });

  it.each(['/services', '/admin'])('checks for the admin area once while booting %s', async (path) => {
    await boot(path);
    // vi.resetModules() gives main.tsx a fresh routes module, so read the mock it actually imported.
    const { isAdminPath } = await import('../site/routes');
    expect(vi.mocked(isAdminPath).mock.calls).toEqual([[path]]);
  });

  it('tags only the values that are present', async () => {
    onProductionHost();
    await boot('/?utm_campaign=cron&utm_medium=readme');
    expect(mocks.setTag.mock.calls).toEqual([['utm_campaign', 'cron']]);
  });

  it('captures attribution but does not initialize Clarity on localhost', async () => {
    expect(window.location.hostname).toBe('localhost');
    await boot('/pricing?utm_source=nuget&utm_campaign=cron');
    expect(await captured()).toHaveBeenCalledTimes(1);
    expect(window.sessionStorage.getItem('kdc_attribution')).not.toBeNull();
    expect(mocks.init).not.toHaveBeenCalled();
    expect(mocks.setTag).not.toHaveBeenCalled();
  });

  it('sets no tag without attribution', async () => {
    await boot('/');
    expect(await captured()).toHaveBeenCalledTimes(1);
    expect(mocks.setTag).not.toHaveBeenCalled();
  });

  it('never captures, initializes or tags on /admin', async () => {
    await boot('/admin?utm_source=nuget&utm_campaign=cron');
    expect(vi.mocked(captureAttribution)).not.toHaveBeenCalled();
    expect(await captured()).not.toHaveBeenCalled();
    expect(mocks.init).not.toHaveBeenCalled();
    expect(mocks.setTag).not.toHaveBeenCalled();
    expect(window.sessionStorage.getItem('kdc_attribution')).toBeNull();
    expect(mocks.hydrateRoot).not.toHaveBeenCalled();
  });

  it('hydrates only after the page chunk has loaded', async () => {
    let loaded = () => {};
    mocks.preloadRoute.mockReturnValue(new Promise<void>((done) => (loaded = done)));
    const booting = boot('/services');
    await vi.waitFor(() => expect(mocks.preloadRoute).toHaveBeenCalledWith('/services'));
    await new Promise((done) => setTimeout(done, 20));
    expect(mocks.hydrateRoot).not.toHaveBeenCalled();
    loaded();
    await booting;
    expect(mocks.hydrateRoot).toHaveBeenCalledTimes(1);
    expect(mocks.createRoot).not.toHaveBeenCalled();
  });
});
