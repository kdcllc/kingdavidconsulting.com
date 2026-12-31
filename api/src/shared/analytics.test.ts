import { describe, expect, it, vi } from 'vitest';
import {
  DAILY_TABLE,
  HITS_TABLE,
  HIT_ENDPOINT,
  HIT_LIMITS,
  HIT_PATH,
  REPORT_MAX_DAYS,
  REPORT_PATH,
  REPORT_TOP_N,
  SALTS_TABLE,
  SITES,
  SITE_HOSTS,
  dayKey,
  deviceForWidth,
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
