// @vitest-environment jsdom
// @vitest-environment-options { "url": "https://kingdavidconsulting.com/" }
import { act, cleanup, render } from '@testing-library/react';
import { createElement, StrictMode } from 'react';
import { MemoryRouter, useNavigate, type NavigateFunction } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HIT_PATH, parseHitPayload } from '../../../api/src/shared/analytics.ts';
import { PageViewTracker, trackPageView } from './pageView';
import { CONTACT_STATUS_ROUTES } from './routes';

const PROD = { pathname: '/pricing', search: '?utm_source=nuget', hostname: 'kingdavidconsulting.com' };

const fakeNav = (webdriver = false) => ({ webdriver, sendBeacon: vi.fn<Navigator['sendBeacon']>(() => true) });

const hit = (body: unknown) => {
  const parsed = parseHitPayload(body as string);
  if (!parsed.ok) throw new Error(`invalid hit body: ${String(body)}`);
  return parsed.value;
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('trackPageView', () => {
  it('sends a valid hit to the same-origin endpoint', () => {
    const nav = fakeNav();
    expect(trackPageView(PROD, 'https://example.com/post', nav, 1280)).toBe(true);
    expect(nav.sendBeacon).toHaveBeenCalledTimes(1);
    const [url, body] = nav.sendBeacon.mock.calls[0]!;
    expect(url).toBe('/api/hit');
    expect(url).toBe(HIT_PATH);
    expect(hit(body)).toEqual({ p: '/pricing', r: 'https://example.com/post', us: 'nuget', w: 1280 });
  });

  it.each([
    ['localhost', { ...PROD, hostname: 'localhost' }],
    ['/admin', { ...PROD, pathname: '/admin' }],
  ])('sends nothing on %s', (_name, loc) => {
    const nav = fakeNav();
    expect(trackPageView(loc, '', nav, 1280)).toBe(false);
    expect(nav.sendBeacon).not.toHaveBeenCalled();
  });

  it.each(['/does-not-exist', '/pricing/'])('sends nothing for the unknown path %s', (pathname) => {
    const nav = fakeNav();
    expect(trackPageView({ ...PROD, pathname }, '', nav, 1280)).toBe(false);
    expect(nav.sendBeacon).not.toHaveBeenCalled();
  });

  it.each(CONTACT_STATUS_ROUTES.map((r) => r.path))('sends one beacon for the contact status page %s', (pathname) => {
    const nav = fakeNav();
    expect(trackPageView({ ...PROD, pathname }, '', nav, 1280)).toBe(true);
    expect(nav.sendBeacon).toHaveBeenCalledTimes(1);
    expect(hit(nav.sendBeacon.mock.calls[0]![1]).p).toBe(pathname);
  });

  it('sends nothing from an automated browser', () => {
    const nav = fakeNav(true);
    expect(trackPageView(PROD, '', nav, 1280)).toBe(false);
    expect(nav.sendBeacon).not.toHaveBeenCalled();
  });

  it('returns false without a navigator or sendBeacon', () => {
    expect(trackPageView(PROD, '', undefined, 1280)).toBe(false);
    expect(trackPageView(PROD, '', { webdriver: false } as Navigator, 1280)).toBe(false);
  });
});

describe('PageViewTracker', () => {
  it('counts path changes only and reports the previous page as referrer', () => {
    const nav = fakeNav();
    vi.stubGlobal('navigator', nav);
    let navigate: NavigateFunction | undefined;
    const Probe = () => {
      navigate = useNavigate();
      return null;
    };
    const { container } = render(
      createElement(
        StrictMode,
        null,
        createElement(MemoryRouter, { initialEntries: ['/'] }, createElement(PageViewTracker), createElement(Probe)),
      ),
    );
    act(() => void navigate!('/agent-kit'));
    act(() => void navigate!('/agent-kit#x'));

    expect(container.innerHTML).toBe('');
    const hits = nav.sendBeacon.mock.calls.map(([, body]) => hit(body));
    expect(hits).toHaveLength(2);
    expect(hits.map((h) => h.p)).toEqual(['/', '/agent-kit']);
    expect(hits[1]!.r).toBe(`${window.location.origin}/`);
  });
});
