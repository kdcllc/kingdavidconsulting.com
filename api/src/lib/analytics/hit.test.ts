import { createHash } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { EMPTY_GEO, type GeoInfo, type HitEntity } from '../../shared/analytics.js';
import { createRateLimiter, type TableLike as RateTable } from '../ratelimit.js';
import { handleHit, type HitDeps } from './hit.js';
import { createAnalyticsStore, type TableLike } from './store.js';

const UA = 'Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const IP = '203.0.113.7';
const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const FIELDS = [
  'browser',
  'city',
  'country',
  'device',
  'os',
  'partitionKey',
  'path',
  'refHost',
  'region',
  'rowKey',
  'utmCampaign',
  'utmMedium',
  'utmSource',
  'visitor',
];

const GEO: GeoInfo = { country: 'US', region: 'Illinois', city: 'Chicago', lat: 41.88, lon: -87.63 };

function setup(day = '2026-12-10') {
  const written: HitEntity[] = [];
  const createEntity = vi.fn((e: object) => Promise.resolve(void written.push(e as HitEntity)));
  const hits = { createEntity } as unknown as TableLike;
  const clock = { time: Date.parse(`${day}T12:00:00Z`) };
  const deps = {
    store: createAnalyticsStore({ hits, daily: hits }),
    geo: vi.fn((_ip: string) => GEO),
    salt: vi.fn(() => Promise.resolve('salt')),
    limiter: { check: vi.fn((_key: string) => Promise.resolve(true)) },
    now: () => clock.time,
    log: vi.fn(),
    retention: vi.fn(() => Promise.resolve()),
  } satisfies HitDeps;
  return { deps, written, createEntity, clock };
}

const request = (headers: Record<string, string> = {}, body: unknown = { p: '/a' }) => ({
  method: 'POST',
  headers: { origin: 'https://kingdavidconsulting.com', 'user-agent': UA, 'x-forwarded-for': `${IP}:5000`, ...headers },
  text: typeof body === 'string' ? body : JSON.stringify(body),
});

const NO_CONTENT = { status: 204, headers: { 'Cache-Control': 'no-store' } };

describe('handleHit', () => {
  it('writes exactly one entity with the contract fields and no network address', async () => {
    const { deps, written } = setup();
    const body = { p: '/a?x=1', r: 'https://News.Example.com/x', us: 's', um: 'm', uc: 'c', w: 500 };
    expect(await handleHit(request({}, body), deps)).toEqual(NO_CONTENT);
    expect(written).toHaveLength(1);
    const entity = written[0]!;
    expect(Object.keys(entity).sort()).toEqual([...FIELDS, 'lat', 'lon'].sort());
    expect(entity).toMatchObject({
      partitionKey: 'main-20261210',
      path: '/a',
      refHost: 'news.example.com',
      utmSource: 's',
      utmMedium: 'm',
      utmCampaign: 'c',
      country: 'US',
      device: 'mobile',
      browser: 'Chrome',
      os: 'Windows',
      visitor: sha(`salt|main|${IP}|${UA}`),
    });
    expect(entity.rowKey).toMatch(new RegExp(`^${9999999999999 - deps.now()}-[0-9a-f]{8}$`));
    expect(JSON.stringify(entity)).not.toContain(IP);
    expect(JSON.stringify(entity)).not.toContain('Mozilla');
    expect(deps.limiter.check).toHaveBeenCalledWith(`h:${sha(`salt|ip|${IP}`)}`);
  });

  it('stores the city location, omitting unknown coordinates, and never the address', async () => {
    const { deps, written } = setup();
    await handleHit(request(), deps);
    expect(deps.geo).toHaveBeenCalledWith(IP);
    expect(written[0]).toMatchObject(GEO);
    expect(JSON.stringify(written)).not.toContain(IP);
    deps.geo.mockReturnValueOnce(EMPTY_GEO);
    await handleHit(request(), deps);
    expect(Object.keys(written[1]!).sort()).toEqual(FIELDS);
    expect(written[1]).toMatchObject({ country: '', region: '', city: '' });
  });

  it.each([
    ['a bot', request({ 'user-agent': 'Mozilla/5.0 (compatible; Googlebot/2.1)' })],
    ['a foreign origin', request({ origin: 'https://evil.example' })],
    ['an opaque origin', request({ origin: 'null', referer: 'https://kingdavidconsulting.com/' })],
    ['a prefetch', request({ purpose: 'prefetch' })],
    ['a Sec-Purpose prefetch', request({ 'sec-purpose': 'prefetch;prerender' })],
    ['an invalid body', request({}, 'not json')],
    ['no body', { ...request(), text: undefined as unknown as string }],
  ])('writes nothing for %s and answers 204', async (_name, req) => {
    const { deps, written } = setup();
    expect(await handleHit(req, deps)).toEqual(NO_CONTENT);
    expect(written).toEqual([]);
    expect(deps.retention).not.toHaveBeenCalled();
  });

  it('falls back to the Referer host and blanks same-site referrers', async () => {
    const { deps, written } = setup();
    const req = request({ referer: 'https://tech.kingdavidconsulting.com/post' }, { p: '/', r: 'https://tech.kingdavidconsulting.com/' });
    delete (req.headers as Record<string, string>).origin;
    await handleHit(req, deps);
    await handleHit(request({}, { p: '/', r: 'not a url' }), deps);
    expect(written.map((e) => [e.partitionKey, e.refHost, e.device])).toEqual([
      ['blog-20261210', '', 'unknown'],
      ['main-20261210', '', 'unknown'],
    ]);
  });

  const MAIN = 'https://kingdavidconsulting.com';
  const BLOG = 'https://tech.kingdavidconsulting.com';

  it.each<[string, string, Record<string, string>, string]>([
    ['same-site main', MAIN, { r: 'https://www.kingdavidconsulting.com/x' }, ''],
    ['blog from the main site', BLOG, { r: `${MAIN}/` }, 'kingdavidconsulting.com'],
    ['blog from www', BLOG, { r: 'https://www.kingdavidconsulting.com/' }, 'kingdavidconsulting.com'],
    ['main from the blog', MAIN, { r: `${BLOG}/post` }, 'tech.kingdavidconsulting.com'],
    ['rf without a referrer', MAIN, { rf: ' News.Example-1 ' }, 'news.example-1'],
    ['rf with a same-site referrer', MAIN, { r: `${MAIN}/x`, rf: 'news' }, ''],
    ['rf with an unreadable referrer', MAIN, { r: 'not a url', rf: 'news' }, ''],
    ['an external referrer over rf', MAIN, { r: 'https://example.com/', rf: 'news' }, 'example.com'],
    ['our other site over rf', BLOG, { r: `${MAIN}/`, rf: 'news' }, 'kingdavidconsulting.com'],
    ['an rf with a space', MAIN, { rf: 'two words' }, ''],
    ['an rf with a slash', MAIN, { rf: 'https://example.com' }, ''],
    ['an oversized rf', MAIN, { rf: `${'a'.repeat(100)}b` }, 'a'.repeat(100)],
    ['an oversized rf with a bad character past the cut', MAIN, { rf: `${'a'.repeat(100)} ` }, 'a'.repeat(100)],
    ['an oversized rf with a bad character inside the cut', MAIN, { rf: `${'a'.repeat(99)} a` }, 'a'.repeat(99)],
    ['an oversized rf with a slash inside the cut', MAIN, { rf: `${'a'.repeat(99)}/a` }, ''],
  ])('stores the referrer host for %s', async (_name, origin, body, refHost) => {
    const { deps, written } = setup();
    await handleHit(request({ origin }, { p: '/a', ...body }), deps);
    expect(written.map((e) => e.refHost)).toEqual([refHost]);
  });

  it('answers 405 to other methods', async () => {
    const { deps, written } = setup();
    expect((await handleHit({ ...request(), method: 'GET' }, deps)).status).toBe(405);
    expect(written).toEqual([]);
  });

  it('caps a flood from one IP even when the user agent rotates', async () => {
    const { deps, written } = setup();
    const rows = new Map<string, number>();
    const table = {
      getEntity: (_pk: string, rk: string) =>
        rows.has(rk) ? Promise.resolve({ count: rows.get(rk)! }) : Promise.reject(Object.assign(new Error('nf'), { statusCode: 404 })),
      upsertEntity: (e: { rowKey: string; count: number }) => Promise.resolve(void rows.set(e.rowKey, e.count)),
      async *listEntities() {},
    } as unknown as RateTable;
    const limiter = createRateLimiter({ table, now: deps.now, limit: 3, windowMs: 3600000 });
    for (let i = 0; i < 5; i++) await handleHit(request({ 'user-agent': `${UA} v${i}` }), { ...deps, limiter });
    expect(written).toHaveLength(3);
  });

  it('lets the hit through and logs when the limiter fails', async () => {
    const { deps, written } = setup();
    deps.limiter.check.mockRejectedValueOnce(Object.assign(new Error(IP), { statusCode: 500 }));
    await handleHit(request(), deps);
    expect(written).toHaveLength(1);
    expect(deps.log.mock.calls).toEqual([['hit limiter failed', 500]]);
  });

  it('logs only the operation and status on a store or salt failure', async () => {
    const { deps, createEntity } = setup();
    createEntity.mockRejectedValueOnce(Object.assign(new Error(IP), { statusCode: 503 }));
    expect(await handleHit(request(), deps)).toEqual(NO_CONTENT);
    deps.salt.mockRejectedValueOnce(Object.assign(new Error(IP), { statusCode: 500 }));
    expect(await handleHit(request(), deps)).toEqual(NO_CONTENT);
    expect(deps.log.mock.calls).toEqual([
      ['hit addHit failed', 503],
      ['hit failed', 500],
    ]);
  });

  it('runs retention once per UTC day, swallowing its errors', async () => {
    const { deps, clock } = setup('2027-03-01');
    deps.retention.mockRejectedValueOnce(new Error('boom'));
    expect(await handleHit(request(), deps)).toEqual(NO_CONTENT);
    await handleHit(request(), deps);
    expect(deps.retention).toHaveBeenCalledTimes(1);
    expect(deps.log).toHaveBeenCalledWith('hit retention failed', 'Error');
    clock.time += 86_400_000;
    await handleHit(request(), deps);
    expect(deps.retention).toHaveBeenCalledTimes(2);
  });
});
