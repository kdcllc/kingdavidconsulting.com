import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { OUTREACH_ENDPOINTS } from '../admin/outreachContract';
import type { Lead } from '../admin/outreachContract';
import { ADMIN_ROUTE, CONTACT_STATUS_ROUTES, getRoute, isAdminPath, shouldTrack, siteRoutes } from '../site/routes';
import { RouteHead } from '../utils/seo';
import mainSource from '../main.tsx?raw';

const LEAD: Lead = {
  id: 'l1',
  organization: 'Beth Shalom',
  type: 'ministry',
  contactName: 'Dana Levi',
  email: 'dana@bethshalom.org',
  website: '',
  country: 'Israel',
  status: 'new',
  notes: '',
  lastContactedAt: '',
  nextFollowUpAt: '',
  source: '',
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

const json = (status: number, body?: unknown) =>
  ({ ok: status >= 200 && status < 300, status, type: 'basic', json: async () => body }) as unknown as Response;

const fetchMock = vi.fn((url: string, init?: RequestInit) => {
  if (url === '/.auth/me') {
    return Promise.resolve(json(200, { clientPrincipal: { userDetails: 'owner@example.com', userRoles: ['admin'] } }));
  }
  if (url === OUTREACH_ENDPOINTS.leads && (init?.method ?? 'GET') === 'GET') {
    return Promise.resolve(json(200, { leads: [LEAD] }));
  }
  return Promise.resolve(json(500, { error: 'unexpected' }));
});

beforeEach(() => {
  fetchMock.mockClear();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.head.querySelectorAll('[data-route-head]').forEach((el) => el.remove());
});

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );

const expectNoSiteChrome = (container: HTMLElement) => {
  expect(container.querySelector('nav.navbar')).toBeNull();
  expect(container.querySelector('#mobile-menu')).toBeNull();
  expect(container.querySelector('.skip-link')).toBeNull();
  expect(container.querySelector('main#main-content')).toBeNull();
  expect(container.querySelector('footer')).toBeNull();
  expect(screen.queryByRole('navigation')).toBeNull();
  expect(screen.queryByRole('contentinfo')).toBeNull();
};

describe('/admin route in App', () => {
  it.each(['/admin', '/admin/'])('renders the Outreach admin at %s without site navigation or footer', async (path) => {
    const { container } = renderAt(path);
    expect(await screen.findByRole('heading', { level: 1, name: 'Outreach' })).toBeInTheDocument();
    expect(await screen.findByText(/Showing 1 of 1 leads\./)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Beth Shalom' })).toBeInTheDocument();
    expectNoSiteChrome(container);
    // Only the mocked fetch was used, for the signed-in user and the lead list.
    expect(fetchMock.mock.calls.map(([url]) => url).sort()).toEqual(['/.auth/me', OUTREACH_ENDPOINTS.leads].sort());
  });

  it('control: a public page still renders the site chrome the admin check looks for', () => {
    const { container } = renderAt('/about');
    expect(container.querySelector('nav.navbar')).not.toBeNull();
    expect(container.querySelector('.skip-link')).not.toBeNull();
    expect(container.querySelector('main#main-content')).not.toBeNull();
    expect(container.querySelector('footer')).not.toBeNull();
    expect(screen.queryByRole('heading', { level: 1, name: 'Outreach' })).toBeNull();
    const urls = fetchMock.mock.calls.map(([url]) => url);
    expect(urls).not.toContain(OUTREACH_ENDPOINTS.leads);
    expect(urls).not.toContain('/.auth/me');
  });

  it('does not treat /administrator as the admin area', () => {
    const { container } = renderAt('/administrator');
    expect(screen.getByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument();
    expect(container.querySelector('nav.navbar')).not.toBeNull();
    expect(screen.queryByRole('heading', { level: 1, name: 'Outreach' })).toBeNull();
  });

  it('sets a noindex robots tag and the admin title in the head at /admin', async () => {
    render(
      <MemoryRouter initialEntries={['/admin']}>
        <RouteHead />
        <App />
      </MemoryRouter>,
    );
    await screen.findByText(/Showing 1 of 1 leads\./);
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex, follow');
    expect(document.title).toContain(ADMIN_ROUTE.title);
  });
});

describe('ADMIN_ROUTE registry entry', () => {
  it('is the noindex /admin route', () => {
    expect(ADMIN_ROUTE.path).toBe('/admin');
    expect(ADMIN_ROUTE.noindex).toBe(true);
  });

  it('is kept out of siteRoutes and the public route lookup', () => {
    expect(siteRoutes.map((r) => r.path)).not.toContain(ADMIN_ROUTE.path);
    expect(siteRoutes.some((r) => isAdminPath(r.path))).toBe(false);
    expect(siteRoutes).not.toContain(ADMIN_ROUTE);
    expect(CONTACT_STATUS_ROUTES.map((r) => r.path)).not.toContain(ADMIN_ROUTE.path);
    expect(getRoute('/admin')).toBeUndefined();
    expect(getRoute('/admin/')).toBeUndefined();
  });
});

describe('isAdminPath', () => {
  it.each(['/admin', '/admin/', '/admin/x', '/admin/leads/42'])('is true for %s', (path) => {
    expect(isAdminPath(path)).toBe(true);
  });

  it.each(['/administrator', '/', '/admins', '/about', '/services/admin', ''])('is false for %s', (path) => {
    expect(isAdminPath(path)).toBe(false);
  });
});

describe('shouldTrack', () => {
  it('is false on the admin area', () => {
    expect(shouldTrack('/admin')).toBe(false);
    expect(shouldTrack('/admin/')).toBe(false);
    expect(shouldTrack('/admin/x')).toBe(false);
  });

  it('is true on public pages, including admin look-alikes', () => {
    expect(shouldTrack('/services')).toBe(true);
    expect(shouldTrack('/')).toBe(true);
    expect(shouldTrack('/administrator')).toBe(true);
  });
});

/** Every Clarity.init call in `source` sits inside an `if (shouldTrack(...)) { ... }` block. */
const clarityInitIsGuarded = (source: string) => {
  const guarded = /if\s*\(\s*shouldTrack\(\s*location\.pathname\s*\)\s*\)\s*\{[^{}]*?Clarity\.init\([^)]*\)[^{}]*\}/g;
  const total = source.match(/Clarity\.init\(/g)?.length ?? 0;
  const outside = source.replace(guarded, '').match(/Clarity\.init\(/g)?.length ?? 0;
  return total > 0 && outside === 0;
};

describe('main.tsx analytics guard', () => {
  it('calls Clarity.init exactly once, only inside a shouldTrack(location.pathname) guard', () => {
    expect(mainSource.match(/Clarity\.init\(/g)).toHaveLength(1);
    expect(clarityInitIsGuarded(mainSource)).toBe(true);
    expect(mainSource).toMatch(/import\s*\{[^}]*\bshouldTrack\b[^}]*\}\s*from\s*['"]\.\/site\/routes['"]/);
  });

  it('rejects an unguarded or wrongly guarded Clarity.init (guard check bites)', () => {
    expect(clarityInitIsGuarded("Clarity.init('id')\n")).toBe(false);
    expect(clarityInitIsGuarded("if (shouldTrack(location.pathname)) {\n  Clarity.init('id')\n}\nClarity.init('id')\n")).toBe(false);
    expect(clarityInitIsGuarded("if (!shouldTrack(location.pathname)) {\n  Clarity.init('id')\n}\n")).toBe(false);
    expect(clarityInitIsGuarded("if (true) {\n  Clarity.init('id')\n}\n")).toBe(false);
    expect(clarityInitIsGuarded('const x = 1\n')).toBe(false);
  });
});
