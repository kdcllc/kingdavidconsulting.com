import { act, render, screen } from '@testing-library/react';
import { Suspense } from 'react';
import { MemoryRouter, useNavigate } from 'react-router-dom';

const chunkError = () => new TypeError('Failed to fetch dynamically imported module: /assets/AboutPage-x.js');
const about = vi.hoisted(() => ({ error: null as Error | null }));
vi.mock('../pages/AboutPage', () => ({
  AboutPage: () => {
    if (about.error) throw about.error;
    return <h1>About</h1>;
  },
}));

/** Fresh modules, as after a page load; sessionStorage is what survives a reload. */
const load = async () => {
  vi.resetModules();
  const modules = await import('../routeModules');
  await modules.preloadAllRoutes();
  const app = await import('../App');
  const reload = vi.spyOn(modules.browser, 'reload').mockImplementation(() => {});
  return { ...modules, ...app, reload };
};

beforeEach(() => {
  sessionStorage.clear();
  about.error = null;
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
});

describe('a page chunk that fails to load', () => {
  const renderRejecting = async () => {
    const modules = await load();
    const Page = modules.lazyWithPreload<object>(() => Promise.reject(chunkError()));
    render(
      <modules.PageErrorBoundary pathname="/about" search="?a=1">
        <Suspense fallback={null}>
          <Page />
        </Suspense>
      </modules.PageErrorBoundary>,
    );
    await screen.findByRole('alert');
    return modules;
  };

  it('reloads once, and the next page load shows the message instead', async () => {
    const first = await renderRejecting();
    expect(first.reload).toHaveBeenCalledTimes(1);
    document.body.innerHTML = '';

    const second = await renderRejecting();
    expect(second.reload).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { level: 1, name: 'This page did not load' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Reload the page' })).toHaveAttribute('href', '/about?a=1');
  });

  it('keeps the navbar and footer, and recovers on navigation', async () => {
    const { default: App } = await load();
    about.error = new Error('render bug');
    const Go = () => {
      const navigate = useNavigate();
      return <button onClick={() => navigate('/privacy')}>go</button>;
    };
    const { container } = render(
      <MemoryRouter initialEntries={['/about']}>
        <App />
        <Go />
      </MemoryRouter>,
    );
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(container.querySelector('nav.navbar')).not.toBeNull();
    expect(container.querySelector('footer')).not.toBeNull();
    act(() => screen.getByText('go').click());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Privacy Notice' })).toBeInTheDocument();
  });

  it('does not reload for an ordinary render error', async () => {
    const { default: App, reload } = await load();
    about.error = new Error('render bug');
    render(
      <MemoryRouter initialEntries={['/about']}>
        <App />
      </MemoryRouter>,
    );
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(reload).not.toHaveBeenCalled();
  });

  it('allows another reload only after a page has stayed up', async () => {
    const { default: App, RELOAD_GUARD_MS } = await load();
    sessionStorage.setItem('kdc:chunk-reload', '1');
    vi.useFakeTimers();
    render(
      <MemoryRouter initialEntries={['/about']}>
        <App />
      </MemoryRouter>,
    );
    vi.advanceTimersByTime(RELOAD_GUARD_MS - 1);
    expect(sessionStorage.getItem('kdc:chunk-reload')).toBe('1');
    vi.advanceTimersByTime(1);
    expect(sessionStorage.getItem('kdc:chunk-reload')).toBeNull();
  });

  it('keeps the guard when a chunk fails after the page rendered', async () => {
    const { default: App, RELOAD_GUARD_MS, reloadOnce, reload } = await load();
    sessionStorage.setItem('kdc:chunk-reload', '1');
    vi.useFakeTimers();
    render(
      <MemoryRouter initialEntries={['/about']}>
        <App />
      </MemoryRouter>,
    );
    expect(reloadOnce()).toBe(false);
    vi.advanceTimersByTime(RELOAD_GUARD_MS);
    expect(sessionStorage.getItem('kdc:chunk-reload')).toBe('1');
    expect(reload).not.toHaveBeenCalled();
  });
});

describe('startRoute', () => {
  const run = async (preload: () => Promise<void>, guarded = false) => {
    const modules = await load();
    if (guarded) sessionStorage.setItem('kdc:chunk-reload', '1');
    const hydrate = vi.fn();
    const renderFresh = vi.fn();
    await modules.startRoute(preload, hydrate, renderFresh);
    return { hydrate, renderFresh, reload: modules.reload };
  };
  const reject = () => Promise.reject(chunkError());

  it('hydrates once the chunk has loaded', async () => {
    const { hydrate, renderFresh, reload } = await run(() => Promise.resolve());
    expect(hydrate).toHaveBeenCalledTimes(1);
    expect(renderFresh).not.toHaveBeenCalled();
    expect(reload).not.toHaveBeenCalled();
  });

  it('reloads on a failed preload, leaving the static page', async () => {
    const { hydrate, renderFresh, reload } = await run(reject);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(hydrate).not.toHaveBeenCalled();
    expect(renderFresh).not.toHaveBeenCalled();
  });

  it('renders fresh when it already reloaded', async () => {
    const { hydrate, renderFresh, reload } = await run(reject, true);
    expect(renderFresh).toHaveBeenCalledTimes(1);
    expect(hydrate).not.toHaveBeenCalled();
    expect(reload).not.toHaveBeenCalled();
  });
});
