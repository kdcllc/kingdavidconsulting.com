import { afterEach, describe, expect, it, vi } from 'vitest';

interface FakeWindow {
  clarity?: { q?: ArrayLike<unknown>[] };
}

function page(search = '?utm_source=x') {
  const scripts: { src: string; async: boolean }[] = [];
  const window: FakeWindow = {};
  const document = {
    referrer: 'https://example.com/',
    createElement: () => ({ src: '', async: false }),
    head: { appendChild: (s: { src: string; async: boolean }) => scripts.push(s) },
  };
  return { search, scripts, window, document };
}

async function load(navigator: object, fake = page(), hostname = 'tech.kingdavidconsulting.com') {
  vi.resetModules();
  vi.stubGlobal('navigator', navigator);
  vi.stubGlobal('location', { pathname: '/a-post', search: fake.search, hostname });
  vi.stubGlobal('document', fake.document);
  vi.stubGlobal('window', fake.window);
  vi.stubGlobal('innerWidth', 800);
  await import('./beacon');
  return fake;
}

const queued = (fake: ReturnType<typeof page>) => (fake.window.clarity?.q ?? []).map((args) => Array.from(args));
const tag = { src: 'https://www.clarity.ms/tag/ukfbb7ttam', async: true };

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

  it('injects the Clarity tag', async () => {
    const fake = await load({ sendBeacon: () => true, webdriver: false });
    expect(fake.scripts).toEqual([tag]);
  });

  it.each(['localhost', 'preview-1.azurestaticapps.net'])('loads no Clarity script on %s', async (host) => {
    const fake = await load({ webdriver: false }, page(), host);
    expect(fake.scripts).toEqual([]);
    expect(fake.window.clarity).toBeUndefined();
  });

  it('stays quiet in automated browsers', async () => {
    const sendBeacon = vi.fn(() => true);
    const fake = await load({ sendBeacon, webdriver: true });
    expect(sendBeacon).not.toHaveBeenCalled();
    expect(fake.scripts).toEqual([]);
    expect(fake.window.clarity).toBeUndefined();
  });

  it('starts Clarity without sendBeacon', async () => {
    const fake = await load({ webdriver: false });
    expect(fake.scripts).toEqual([tag]);
  });

  it('tags the utm source and campaign', async () => {
    const fake = await load({ webdriver: false }, page('?utm_source=x&utm_campaign=launch'));
    expect(queued(fake)).toEqual([
      ['set', 'utm_source', 'x'],
      ['set', 'utm_campaign', 'launch'],
    ]);
  });

  it('sets no tags without utm parameters', async () => {
    const fake = await load({ webdriver: false }, page(''));
    expect(queued(fake)).toEqual([]);
  });

  it('starts Clarity only once per page', async () => {
    const fake = await load({ webdriver: false });
    await load({ webdriver: false }, fake);
    expect(fake.scripts).toEqual([tag]);
    expect(queued(fake)).toHaveLength(1);
  });
});
