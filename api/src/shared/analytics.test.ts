import { describe, expect, it, vi } from 'vitest';
import {
  AI_ASSISTANTS,
  BLOG_POSTS_MANIFEST_FILE,
  CHART_RANGES,
  DAILY_TABLE,
  EMPTY_GEO,
  HITS_TABLE,
  HIT_ENDPOINT,
  HIT_LIMITS,
  HIT_PATH,
  REPORT_CITY_TOP_N,
  REPORT_MAX_DAYS,
  REPORT_PATH,
  REPORT_TOP_N,
  SALTS_TABLE,
  SITES,
  SITE_HOSTS,
  aiAssistantForHost,
  cityKey,
  dayKey,
  deviceForWidth,
  parseBlogPostsManifest,
  parseCityKey,
  parseHitPayload,
  parseReportQuery,
  sendPageView,
  siteForHost,
} from './analytics.js';

describe('constants', () => {
  it('freezes the contract values', () => {
    expect(SITES).toEqual(['main', 'blog']);
    expect(SITE_HOSTS).toEqual({
      main: ['kingdavidconsulting.com', 'www.kingdavidconsulting.com'],
      blog: ['tech.kingdavidconsulting.com'],
    });
    expect([HIT_ENDPOINT, HIT_PATH]).toEqual(['https://kingdavidconsulting.com/api/hit', '/api/hit']);
    expect(HIT_LIMITS).toEqual({ path: 200, referrer: 300, utm: 100, bodyBytes: 2048 });
    expect([HITS_TABLE, DAILY_TABLE, SALTS_TABLE]).toEqual(['Hits', 'HitsDaily', 'HitSalts']);
    expect([REPORT_PATH, REPORT_MAX_DAYS, REPORT_TOP_N]).toEqual(['/api/outreach/analytics/report', 366, 50]);
  });
});

describe('siteForHost', () => {
  it.each([
    ['kingdavidconsulting.com', 'main'],
    ['WWW.KingDavidConsulting.com:443', 'main'],
    ['tech.kingdavidconsulting.com', 'blog'],
    ['localhost:5173', null],
    ['kingdavidconsulting.com.evil.test', null],
  ])('%s -> %s', (host, site) => {
    expect(siteForHost(host)).toBe(site);
  });
});

const parse = (value: unknown) => parseHitPayload(JSON.stringify(value));

describe('parseHitPayload', () => {
  it('keeps valid fields and ignores unknown keys', () => {
    const full = { p: '/a', r: 'https://example.com/x', us: 's', um: 'm', uc: 'c', w: 800 };
    expect(parse({ ...full, extra: 1 })).toEqual({ ok: true, value: full });
  });

  it('leaves absent optional fields absent', () => {
    expect(parse({ p: '/' })).toStrictEqual({ ok: true, value: { p: '/' } });
  });

  it('removes a query and hash from the path', () => {
    expect(parse({ p: '/a?x=1#y' })).toEqual({ ok: true, value: { p: '/a' } });
  });

  it.each(['nope', '[]', 'null', '"/a"', '5'])('rejects body %s', (text) => {
    expect(parseHitPayload(text)).toEqual({ ok: false });
  });

  it.each([undefined, 5, '', 'a', '//a', '/a//b', '/a/../b', '/a\u0000', `/${'a'.repeat(200)}`])('rejects path %j', (p) => {
    expect(parse({ p })).toEqual({ ok: false });
  });

  it('accepts a path at the limit', () => {
    expect(parse({ p: `/${'a'.repeat(199)}` }).ok).toBe(true);
  });

  it('limits the body in UTF-8 bytes', () => {
    const at = (size: number) => `{"p":"/"}${' '.repeat(size - 9)}`;
    expect(parseHitPayload(at(2048)).ok).toBe(true);
    expect(parseHitPayload(at(2049)).ok).toBe(false);
    const wide = JSON.stringify({ p: '/', x: 'é'.repeat(1100) });
    expect(wide.length).toBeLessThan(2048);
    expect(parseHitPayload(wide).ok).toBe(false);
  });

  it('drops invalid optional fields', () => {
    const bad = { p: '/', r: 'r'.repeat(301), us: 'u'.repeat(101), um: 5, uc: 'a\n', w: 1.5 };
    expect(parse(bad)).toStrictEqual({ ok: true, value: { p: '/' } });
  });

  it.each([-1, 10001, '800'])('drops width %j', (w) => {
    expect(parse({ p: '/', w })).toStrictEqual({ ok: true, value: { p: '/' } });
  });
});

describe('deviceForWidth and dayKey', () => {
  it.each([
    [undefined, 'unknown'],
    [0, 'mobile'],
    [767, 'mobile'],
    [768, 'tablet'],
    [1023, 'tablet'],
    [1024, 'desktop'],
  ])('%s -> %s', (width, device) => {
    expect(deviceForWidth(width)).toBe(device);
  });

  it('uses the UTC day', () => {
    expect(dayKey(Date.parse('2026-12-30T23:59:59Z'))).toBe('20261230');
    expect(dayKey(Date.parse('2026-12-31T00:00:00Z'))).toBe('20261231');
  });
});

describe('parseReportQuery', () => {
  const read = (q: string) => parseReportQuery(new URLSearchParams(q), '2026-12-30');

  it('defaults to all sites and the last 30 days', () => {
    expect(read('')).toEqual({ ok: true, value: { site: 'all', from: '2026-12-01', to: '2026-12-30' } });
  });

  it('counts the default from back from to', () => {
    expect(read('site=blog&to=2026-03-01')).toEqual({ ok: true, value: { site: 'blog', from: '2026-01-31', to: '2026-03-01' } });
  });

  it('accepts a single day and the longest range', () => {
    expect(read('site=main&from=2026-12-30&to=2026-12-30').ok).toBe(true);
    expect(read('from=2024-01-01&to=2024-12-31').ok).toBe(true);
  });

  it.each(['site=x', 'from=2026-12-31', 'from=2024-01-01&to=2025-01-01', 'from=2026-2-1', 'from=', 'to=2026-02-30', 'to=yesterday'])(
    'rejects %s',
    (q) => {
      expect(read(q)).toEqual({ ok: false, error: expect.any(String) as string });
    },
  );
});

describe('sendPageView', () => {
  const view = (pathname: string, search = '', hostname = 'tech.kingdavidconsulting.com', referrer = '', width = 500) => {
    const send = vi.fn((_url: string, _body: string) => true);
    const result = sendPageView({ endpoint: HIT_ENDPOINT, location: { pathname, search, hostname }, referrer, width, send });
    return { result, send };
  };

  it('sends the path, referrer, utm values and width', () => {
    const { result, send } = view('/post', '?utm_source=a&amp;utm_medium=b&utm_campaign=c&q=1', undefined, 'https://example.com/');
    expect(result).toBe(true);
    expect(send).toHaveBeenCalledWith(
      HIT_ENDPOINT,
      JSON.stringify({ p: '/post', r: 'https://example.com/', us: 'a', um: 'b', uc: 'c', w: 500 }),
    );
  });

  it('omits absent values and an invalid width', () => {
    expect(view('/', '', undefined, '', NaN).send).toHaveBeenCalledWith(HIT_ENDPOINT, '{"p":"/"}');
  });

  it.each([
    ['ref', '?ref=News.Example', 'News.Example'],
    ['source', '?source=partner', 'partner'],
    ['ref over source', '?source=partner&ref=news', 'news'],
    ['source when ref is empty', '?ref=&source=partner', 'partner'],
  ])('sends the link referral from %s as rf', (_name, search, rf) => {
    const { send } = view('/', search, undefined, '', NaN);
    const body = send.mock.calls[0]?.[1] ?? '';
    expect(JSON.parse(body)).toEqual({ p: '/', rf });
    expect(parseHitPayload(body)).toEqual({ ok: true, value: { p: '/', rf } });
  });

  it('sends no rf without ref or source, and the parser cuts an oversized one to 100 characters', () => {
    expect(view('/', '?utm_source=a', undefined, '', NaN).send).toHaveBeenCalledWith(HIT_ENDPOINT, '{"p":"/","us":"a"}');
    const cut = 'a'.repeat(100);
    expect(parse({ p: '/', rf: cut })).toEqual({ ok: true, value: { p: '/', rf: cut } });
    expect(parse({ p: '/', rf: `${cut}b` })).toEqual({ ok: true, value: { p: '/', rf: cut } });
    expect(parse({ p: '/', rf: 7 })).toEqual({ ok: true, value: { p: '/' } });
  });

  it('returns what send returns', () => {
    const location = { pathname: '/', search: '', hostname: 'kingdavidconsulting.com' };
    expect(sendPageView({ endpoint: HIT_PATH, location, referrer: '', width: 1, send: () => false })).toBe(false);
  });

  it.each([
    ['/', 'localhost'],
    ['/', 'preview.azurestaticapps.net'],
    ['/admin', 'kingdavidconsulting.com'],
    ['/admin/x', 'kingdavidconsulting.com'],
  ])('does not send %s on %s', (pathname, hostname) => {
    const { result, send } = view(pathname, '', hostname);
    expect(result).toBe(false);
    expect(send).not.toHaveBeenCalled();
  });

  it('tracks look-alikes of the admin path', () => {
    expect(view('/administration').send).toHaveBeenCalled();
  });
});

describe('location', () => {
  const city = { country: 'US', region: 'Florida', city: 'Miami', lat: 25.77, lon: -80.19 };

  it('round-trips a known city', () => {
    expect(cityKey(city)).toBe('US|Florida|Miami|25.77|-80.19');
    expect(parseCityKey(cityKey(city))).toEqual(city);
  });

  it('formats coordinates to 2 decimals and leaves unknown ones empty', () => {
    expect(cityKey({ ...city, lat: 25, lon: -80.1 })).toBe('US|Florida|Miami|25.00|-80.10');
    const bare = { ...EMPTY_GEO, country: 'US' };
    expect(cityKey(bare)).toBe('US||||');
    expect(parseCityKey('US||||')).toEqual(bare);
  });

  it('gives no key without a country', () => {
    expect(EMPTY_GEO).toEqual({ country: '', region: '', city: '', lat: null, lon: null });
    expect(cityKey({ ...city, country: '' })).toBe('');
  });

  it('replaces | in names', () => {
    expect(cityKey({ ...city, region: 'a|b', city: 'c|d|e' })).toBe('US|a/b|c/d/e|25.77|-80.19');
  });

  it('reads non-numeric coordinates as null', () => {
    expect(parseCityKey('US|r|c|x|Infinity')).toEqual({ country: 'US', region: 'r', city: 'c', lat: null, lon: null });
  });

  it.each(['', 'US|r|c|1', 'US|r|c|1|2|3', 'us|r|c|1|2', 'USA|r|c|1|2', '|r|c|1|2'])('rejects key %j', (key) => {
    expect(parseCityKey(key)).toBeNull();
  });
});

describe('aiAssistantForHost', () => {
  it('matches every listed host', () => {
    for (const { name, hosts } of AI_ASSISTANTS) for (const host of hosts) expect(aiAssistantForHost(host)).toBe(name);
    expect(AI_ASSISTANTS.map((a) => a.name)).toEqual(['ChatGPT', 'Perplexity', 'Gemini', 'Claude', 'Copilot']);
  });

  it.each([
    ['www.chatgpt.com:443', 'ChatGPT'],
    ['Claude.AI', 'Claude'],
    ['labs.perplexity.ai', 'Perplexity'],
    ['example.com', null],
    ['notclaude.ai', null],
    ['claude.ai.evil.test', null],
    ['google.com', null],
    ['', null],
  ])('%j -> %s', (host, name) => {
    expect(aiAssistantForHost(host)).toBe(name);
  });
});

describe('parseBlogPostsManifest', () => {
  const post = { url: '/a-post', title: 'A post', date: '2026-12-01', minutes: 4, text: 'ignored' };

  it('keeps the post fields', () => {
    expect(parseBlogPostsManifest(JSON.stringify([post]))).toEqual([{ slug: 'a-post', title: 'A post', minutes: 4, date: '2026-12-01' }]);
  });

  it('skips invalid entries', () => {
    const bad = [
      null,
      5,
      { ...post, url: undefined },
      { ...post, url: 'a-post' },
      { ...post, url: '/' },
      { ...post, url: '/tags/x' },
      { ...post, title: 1 },
      { ...post, minutes: undefined },
      { ...post, minutes: 0 },
      { ...post, minutes: 1.5 },
      { ...post, minutes: '4' },
    ];
    expect(parseBlogPostsManifest(JSON.stringify([...bad, post])).map((p) => p.slug)).toEqual(['a-post']);
  });

  it.each(['', 'nope', '{}', 'null', '"x"'])('gives [] for %j', (text) => {
    expect(parseBlogPostsManifest(text)).toEqual([]);
  });
});

describe('report constants', () => {
  it('freezes the location, range and manifest values', () => {
    expect([REPORT_CITY_TOP_N, CHART_RANGES, BLOG_POSTS_MANIFEST_FILE]).toEqual([200, [7, 30, 90], 'blog-posts.json']);
  });
});
