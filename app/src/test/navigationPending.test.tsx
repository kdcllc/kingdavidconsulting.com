import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { isPrefetching, prefetchOnIntent } from '../routeModules';

/** Renders App on `/` from a fresh module graph, so no chunk is already loaded by the setup file. */
async function renderHome(about?: () => Promise<{ default: () => React.JSX.Element }>) {
  vi.resetModules();
  const modules = await import('../routeModules');
  if (about) modules.routeLoaders['/about'] = about;
  const { default: App } = await import('../App');
  await modules.preloadRoute('/');
  await modules.preloadRoute('/pricing');
  vi.useFakeTimers();
  render(
    <MemoryRouter initialEntries={['/']} useTransitions={false}>
      <App />
    </MemoryRouter>,
  );
  return { modules, main: screen.getByRole('main'), status: screen.getByRole('status') };
}

const navigate = (path: string) =>
  act(async () => {
    fireEvent.click(document.querySelector(`nav a[href="${path}"]`)!);
  });
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

describe('pending navigation', () => {
  afterEach(() => {
    vi.useRealTimers();
    window.sessionStorage.clear();
  });

  it('never shows indicator text for an already loaded page', async () => {
    const { main, status } = await renderHome();
    const texts: string[] = [];
    const observer = new MutationObserver(() => texts.push(status.textContent ?? ''));
    observer.observe(status, { childList: true, subtree: true, characterData: true });

    await navigate('/pricing');
    await wait(1000);
    observer.disconnect();

    expect(main.querySelector('h1')).not.toBeNull();
    expect(document.querySelector('nav a[href="/pricing"]')).not.toBeNull();
    expect(texts.join('')).toBe('');
    expect(status).toBeEmptyDOMElement();
  });

  it('blocks the outgoing page at once and shows progress after a delay until the chunk loads', async () => {
    let arrive!: () => void;
    const gate = new Promise<void>((resolve) => (arrive = resolve));
    const { main, status } = await renderHome(async () => {
      await gate;
      return { default: () => <h1>Arrived</h1> };
    });
    const oldHeading = main.querySelector('h1')!.textContent;
    expect(main).not.toHaveAttribute('inert');

    await navigate('/about');
    expect(main).toHaveAttribute('aria-busy', 'true');
    expect(main).toHaveAttribute('inert');
    expect(main.querySelector('h1')).toHaveTextContent(oldHeading!);
    await wait(149);
    expect(status).toBeEmptyDOMElement();
    expect(main.style.opacity).toBe('');
    await wait(1);
    expect(status).toHaveTextContent('Loading page');
    expect(main.style.opacity).toBe('0.6');

    await act(async () => arrive());
    await wait(0);
    expect(screen.getByRole('heading', { name: 'Arrived' })).toBeInTheDocument();
    expect(status).toBeEmptyDOMElement();
    expect(main).not.toHaveAttribute('aria-busy');
    expect(main.style.opacity).toBe('');
    expect(main).not.toHaveAttribute('inert');
  });

  it('reaches the error boundary and reloads when the next chunk fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    let fail!: (error: Error) => void;
    const gate = new Promise<never>((_, reject) => (fail = reject));
    const { modules, main, status } = await renderHome(() => gate);
    const reload = vi.spyOn(modules.browser, 'reload').mockImplementation(() => {});

    await navigate('/about');
    await wait(150);
    await act(async () => fail(new TypeError('Failed to fetch dynamically imported module')));
    await wait(0);

    expect(screen.getByRole('heading', { name: 'This page did not load' })).toBeInTheDocument();
    expect(reload).toHaveBeenCalledTimes(1);
    expect(status).toBeEmptyDOMElement();
    expect(main).not.toHaveAttribute('inert');
  });
});

describe('prefetchOnIntent', () => {
  it('preloads each same-origin path once, on hover, focus or touch', async () => {
    document.body.innerHTML =
      '<a href="/about"><span>About</span></a><a href="/work#x">Work</a><a href="//example.com/a">x</a><a href="#top">y</a>';
    const preload = vi.fn().mockRejectedValue(new Error('offline'));
    const stop = prefetchOnIntent(document, preload);
    const [about, work, external, hash] = document.querySelectorAll('a');
    about!.querySelector('span')!.dispatchEvent(new Event('pointerover', { bubbles: true }));
    expect(isPrefetching()).toBe(true);
    about!.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    work!.dispatchEvent(new Event('focusin', { bubbles: true }));
    external!.dispatchEvent(new Event('touchstart', { bubbles: true }));
    hash!.dispatchEvent(new Event('pointerover', { bubbles: true }));
    expect(preload.mock.calls).toEqual([['/about'], ['/work']]);
    await vi.waitFor(() => expect(isPrefetching()).toBe(false));
    stop();
    document.body.innerHTML = '<a href="/pricing">Pricing</a>';
    document.querySelector('a')!.dispatchEvent(new Event('pointerover', { bubbles: true }));
    expect(preload).toHaveBeenCalledTimes(2);
    document.body.innerHTML = '';
  });
});

describe('main.tsx navigation wiring', () => {
  it('uses urgent router updates and does not reload for a failed intent prefetch', async () => {
    vi.resetModules();
    const render = vi.fn();
    const reloadOnce = vi.fn();
    let prefetching = true;
    vi.doMock('virtual:pwa-register', () => ({ registerSW: () => vi.fn() }));
    vi.doMock('@microsoft/clarity', () => ({ default: { init: vi.fn(), setTag: vi.fn() } }));
    vi.doMock('react-dom/client', () => ({ createRoot: () => ({ render }), hydrateRoot: vi.fn() }));
    vi.doMock('../App.tsx', () => ({ default: () => null }));
    vi.doMock('../routeModules', async (importOriginal) => ({
      ...(await importOriginal<typeof import('../routeModules')>()),
      reloadOnce,
      isPrefetching: () => prefetching,
    }));
    document.body.innerHTML = '<div id="root"></div>';
    await import('../main');

    // <StrictMode><BrowserRouter>
    expect(render.mock.calls[0]![0].props.children.props.useTransitions).toBe(false);
    window.dispatchEvent(new Event('vite:preloadError'));
    expect(reloadOnce).not.toHaveBeenCalled();
    prefetching = false;
    window.dispatchEvent(new Event('vite:preloadError'));
    expect(reloadOnce).toHaveBeenCalledTimes(1);
    document.body.innerHTML = '';
  });
});
