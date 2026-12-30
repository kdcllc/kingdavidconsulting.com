import { createElement, Suspense } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { render } from './entry-server';
import { lazyWithPreload, preloadRoute, routeLoaders } from './routeModules';
import { CONTACT_STATUS_ROUTES, siteRoutes } from './site/routes';

const Page = ({ name }: { name: string }) => createElement('h1', null, name);
const html = (Component: ReturnType<typeof lazyWithPreload<{ name: string }>>) =>
  renderToString(createElement(Suspense, { fallback: 'loading' }, createElement(Component, { name: 'ready' })));

describe('routeModules', () => {
  it('has a loader for every public and contact status route', () => {
    const expected = [...siteRoutes, ...CONTACT_STATUS_ROUTES].map((r) => r.path).sort();
    expect(Object.keys(routeLoaders).sort()).toEqual(expected);
  });

  it('renders the fallback until the module loads, then synchronously', async () => {
    const loader = vi.fn(async () => ({ default: Page }));
    const Component = lazyWithPreload(loader);
    expect(html(Component)).toContain('loading');
    await vi.waitFor(() => expect(html(Component)).toContain('<h1>ready</h1>'));
    expect(html(Component)).not.toContain('loading');
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it('retries a failed import', async () => {
    const loader = vi.fn().mockRejectedValue(new Error('offline'));
    html(lazyWithPreload<{ name: string }>(loader));
    await vi.waitFor(() => expect(loader).toHaveBeenCalledTimes(1));
    html(lazyWithPreload<{ name: string }>(loader));
    await vi.waitFor(() => expect(loader).toHaveBeenCalledTimes(2));
  });

  it.each(['/', '/about/', '/About', '/no-such-page', '/constructor'])('preloadRoute resolves for %s', async (path) => {
    await expect(preloadRoute(path)).resolves.toBeUndefined();
  });

  it('prerenders the home page in full, without Suspense fallback markers', () => {
    const out = render('/');
    expect(out).toMatch(/<h1[\s>]/);
    expect(out).not.toContain('<!--$?-->');
    expect(out).not.toContain('<!--$!-->');
    expect(out).not.toContain('<template');
  });

  it.each(Object.keys(routeLoaders))('prerenders %s without fallback markers', (path) => {
    const out = render(path);
    expect(out).toMatch(/<h1[\s>]/);
    expect(out).not.toMatch(/<template|<!--\$[?!]-->/);
  });
});
