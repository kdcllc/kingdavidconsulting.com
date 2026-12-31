import { afterEach, describe, expect, it, vi } from 'vitest';

async function load(navigator: object) {
  vi.resetModules();
  vi.stubGlobal('navigator', navigator);
  vi.stubGlobal('location', { pathname: '/a-post', search: '?utm_source=x', hostname: 'tech.kingdavidconsulting.com' });
  vi.stubGlobal('document', { referrer: 'https://example.com/' });
  vi.stubGlobal('innerWidth', 800);
  await import('./beacon');
}

describe('beacon', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sends one page view on load', async () => {
    const sendBeacon = vi.fn(() => true);
    await load({ sendBeacon, webdriver: false });
    expect(sendBeacon).toHaveBeenCalledExactlyOnceWith(
      'https://kingdavidconsulting.com/api/hit',
      JSON.stringify({ p: '/a-post', r: 'https://example.com/', us: 'x', w: 800 }),
    );
  });

  it('stays quiet in automated browsers and without sendBeacon', async () => {
    const sendBeacon = vi.fn(() => true);
    await load({ sendBeacon, webdriver: true });
    expect(sendBeacon).not.toHaveBeenCalled();
    await expect(load({ webdriver: false })).resolves.toBeUndefined();
  });
});
