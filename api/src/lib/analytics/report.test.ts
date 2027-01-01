import { describe, expect, it, vi } from 'vitest';
import type { AnalyticsReport, BlogPostMeta, HitEntity } from '../../shared/analytics.js';
import { HASHNODE_BASELINE } from './hashnodeBaseline.js';
import { handleReport, type ReportDeps, type ReportReq } from './report.js';
import type { AnalyticsStore, Rollup } from './store.js';

const hit = (visitor: string, path: string) =>
  ({ path, visitor, refHost: '', country: 'US', device: 'desktop', browser: 'Chrome', os: 'Linux', utmSource: '' }) as HitEntity;

function setup(today = '2026-11-10', posts: BlogPostMeta[] = []) {
  const hits: Record<string, HitEntity[]> = {
    'main-20261109': [hit('a', '/'), hit('a', '/')],
    'blog-20261109': [hit('a', '/')],
    'main-20261110': [hit('b', '/today')],
  };
  const daily = new Map<string, Rollup>();
  const store = {
    addHit: vi.fn(() => Promise.resolve()),
    listHits: vi.fn((site: string, day: string) => Promise.resolve(hits[`${site}-${day}`] ?? [])),
    getDaily: vi.fn((site: string, day: string) => Promise.resolve(daily.get(`${site}-${day}`) ?? null)),
    listDaily: vi.fn((site: string) =>
      Promise.resolve(
        [...daily].filter(([key]) => key.startsWith(`${site}-`)).map(([key, rollup]) => ({ day: key.slice(site.length + 1), rollup })),
      ),
    ),
    putDaily: vi.fn((site: string, day: string, r: Rollup) => Promise.resolve(void daily.set(`${site}-${day}`, r))),
    listOldPartitions: vi.fn(() => Promise.resolve([])),
    deleteHits: vi.fn(() => Promise.resolve()),
  } satisfies AnalyticsStore;
  const deps: ReportDeps = {
    getStore: () => Promise.resolve(store),
    posts: () => posts,
    now: () => Date.parse(`${today}T12:00:00Z`),
    log: vi.fn(),
  };
  return { store, deps, hits, daily };
}

const principal = (roles: string[]) => ({ 'x-ms-client-principal': Buffer.from(JSON.stringify({ userRoles: roles })).toString('base64') });
const admin = (query: string): ReportReq => ({ method: 'GET', headers: principal(['admin']), query: new URLSearchParams(query) });
const RANGE = 'from=2026-11-09&to=2026-11-11';

describe('handleReport', () => {
  it('answers 401 without a principal and 403 without the admin role, before touching storage', async () => {
    const { deps, store } = setup();
    expect((await handleReport({ headers: {} }, deps)).status).toBe(401);
    expect((await handleReport({ headers: principal(['authenticated']) }, deps)).status).toBe(403);
    expect(store.listHits).not.toHaveBeenCalled();
    expect(store.listOldPartitions).not.toHaveBeenCalled();
  });

  it('answers 400 to an invalid query', async () => {
    const { deps } = setup();
    expect(await handleReport(admin('site=nope'), deps)).toMatchObject({ status: 400, jsonBody: { error: 'unknown site' } });
  });

  it('merges both sites, with daily uniques summed and future days empty', async () => {
    const { deps, store } = setup();
    const res = await handleReport(admin(RANGE), deps);
    expect(res).toMatchObject({ status: 200, headers: { 'Cache-Control': 'no-store' } });
    const report = res.jsonBody as AnalyticsReport;
    expect(report.totals).toEqual({ views: 4, uniques: 3 });
    expect(report.days).toEqual([
      { date: '2026-11-09', views: 3, uniques: 2, imported: 0 },
      { date: '2026-11-10', views: 1, uniques: 1, imported: 0 },
      { date: '2026-11-11', views: 0, uniques: 0, imported: 0 },
    ]);
    expect(report.paths).toEqual([
      { key: '/', views: 3 },
      { key: '/today', views: 1 },
    ]);
    // The 90-day retention window: 89 past days per site are rolled up, today and the future are not.
    const stored = store.putDaily.mock.calls.map((c) => `${c[0]}-${c[1]}`);
    expect(stored).toHaveLength(178);
    expect(stored).toEqual(expect.arrayContaining(['main-20260813', 'blog-20261109']));
    expect(stored).not.toContain('main-20261110');
    expect(store.listOldPartitions).toHaveBeenCalledTimes(1);
  });

  it('reads a rolled-up past day from storage on the second call and keeps today live', async () => {
    const { deps, store } = setup();
    await handleReport(admin(`site=main&${RANGE}`), deps);
    store.listHits.mockClear();
    const res = await handleReport(admin(`site=main&${RANGE}`), deps);
    expect((res.jsonBody as AnalyticsReport).totals.views).toBe(3);
    expect(store.listHits.mock.calls).toEqual([['main', '20261110']]);
  });

  it('counts a raw-only day 45 days old in all-time and stores its rollup', async () => {
    const { deps, hits, daily } = setup();
    for (const key of Object.keys(hits)) delete hits[key];
    hits['main-20260926'] = [hit('a', '/'), hit('b', '/')];
    const report = (await handleReport(admin('site=main'), deps)).jsonBody as AnalyticsReport;
    expect(report.windows).toEqual({ last7: 0, last30: 0, allTime: 2 });
    expect(daily.get('main-20260926')).toMatchObject({ views: 2, uniques: 2 });
  });

  it('caps each dimension at 50 rows', async () => {
    const { deps, store } = setup();
    store.listHits.mockResolvedValue(Array.from({ length: 51 }, (_, i) => hit('a', `/${i}`)));
    const res = await handleReport(admin('site=main&from=2026-11-10&to=2026-11-10'), deps);
    expect((res.jsonBody as AnalyticsReport).paths).toHaveLength(50);
  });

  it('answers 500 server on a store error or without storage', async () => {
    const { deps, store } = setup();
    store.listDaily.mockRejectedValueOnce(Object.assign(new Error('x'), { statusCode: 503 }));
    const failed = { status: 500, jsonBody: { error: 'server' }, headers: { 'Cache-Control': 'no-store' } };
    expect(await handleReport(admin(RANGE), deps)).toMatchObject(failed);
    expect(await handleReport(admin(RANGE), { ...deps, getStore: () => Promise.resolve(null) })).toMatchObject(failed);
  });

  it('reports the imported history of an empty blog on the cutover day', async () => {
    const { deps, hits } = setup('2026-12-31');
    for (const key of Object.keys(hits)) delete hits[key];
    const report = (await handleReport(admin('site=blog'), deps)).jsonBody as AnalyticsReport;
    expect(report.windows).toEqual({ last7: 56, last30: 186, allTime: 1883 });
    expect(report.days).toHaveLength(30);
    expect(report.days.map((d) => [d.date, d.imported, d.views])).toEqual(
      Object.entries(HASHNODE_BASELINE.days).map(([d, v]) => [d, v, v]),
    );
    expect(report.totals).toEqual({ views: 186, uniques: 0 });
    expect(report.posts).toHaveLength(16);
    expect(Object.fromEntries(report.posts.map((p) => [p.slug, p.allTime]))).toEqual(HASHNODE_BASELINE.posts);
    expect(report.posts[0]).toEqual({
      slug: 'deploying-ravendb-accelerator-to-azure-container-apps-using-azd-up',
      title: 'deploying-ravendb-accelerator-to-azure-container-apps-using-azd-up',
      minutes: null,
      views: 0,
      allTime: 164,
      imported: 164,
    });
    expect(report.baseline).toEqual({ source: 'hashnode', through: '2026-12-31', allTime: 1883 });
  });

  it('adds live and stored blog views to windows and posts, ignoring main paths', async () => {
    const slug = 'why-i-built-agent-kit';
    const { deps, hits, daily, store } = setup('2027-02-15', [
      { slug, title: 'Why', minutes: 4, date: '2026-12-01' },
      { slug: 'new-post', title: 'New', minutes: 2, date: '2027-02-01' },
    ]);
    hits['blog-20270215'] = [hit('a', `/${slug}`), hit('a', '/archive'), hit('a', '/unlisted')];
    hits['main-20270215'] = [hit('a', `/${slug}`)];
    // Older than the 30-day window, so only listDaily can supply it.
    daily.set('blog-20261101', {
      views: 5,
      uniques: 1,
      paths: [{ key: `/${slug}`, views: 5 }],
      referrers: [],
      countries: [],
      devices: [],
      browsers: [],
      os: [],
      utmSources: [],
      cities: [],
      aiReferrers: [],
    });
    const report = (await handleReport(admin('site=all'), deps)).jsonBody as AnalyticsReport;
    expect(report.windows).toEqual({ last7: 4, last30: 4, allTime: 1883 + 5 + 4 });
    expect(store.listDaily.mock.calls).toEqual([['main'], ['blog']]);
    expect(store.getDaily).not.toHaveBeenCalled();
    expect(report.posts.find((p) => p.slug === slug)).toEqual({ slug, title: 'Why', minutes: 4, views: 1, allTime: 21, imported: 15 });
    expect(report.posts.find((p) => p.slug === 'new-post')).toMatchObject({ allTime: 0, minutes: 2 });
    expect(report.posts.map((p) => p.slug)).not.toContain('unlisted');
    expect(report.posts.map((p) => p.slug)).not.toContain('archive');
    expect(report.posts).toHaveLength(17);
  });

  it('gives the main site no baseline, imported views or posts', async () => {
    const { deps, hits } = setup('2026-12-31', [{ slug: 'a', title: 'A', minutes: 1, date: '' }]);
    for (const key of Object.keys(hits)) delete hits[key];
    const report = (await handleReport(admin('site=main'), deps)).jsonBody as AnalyticsReport;
    expect(report).toMatchObject({ baseline: null, posts: [], windows: { last7: 0, last30: 0, allTime: 0 } });
    expect(report.referrersSince).toBe('2027-01-01');
    expect(report.totals.views).toBe(0);
    expect(report.days.every((d) => d.imported === 0 && d.views === 0)).toBe(true);
  });

  it('caps cities at 200 rows, not 50', async () => {
    const { deps, store } = setup();
    store.listHits.mockResolvedValue(Array.from({ length: 201 }, (_, i) => ({ ...hit('a', '/'), region: '', city: `c${i}` })));
    const report = (await handleReport(admin('site=main&from=2026-11-10&to=2026-11-10'), deps)).jsonBody as AnalyticsReport;
    expect(report.cities).toHaveLength(200);
  });

  it.each<[string, BlogPostMeta[], string[]]>([
    ['a manifest', ['a', 'b'].map((slug) => ({ slug, title: slug, minutes: 1, date: '' })), ['a', 'b']],
    ['no manifest', [], ['a', 'sponsor']],
  ])('lists as articles, with %s, only the expected slugs plus the baseline', async (_name, posts, slugs) => {
    const { deps, hits } = setup('2026-11-10', posts);
    hits['blog-20261109'] = [hit('a', '/a'), hit('a', '/sponsor'), hit('a', '/search')];
    const report = (await handleReport(admin(`site=blog&${RANGE}`), deps)).jsonBody as AnalyticsReport;
    expect(report.posts.map((p) => p.slug).sort()).toEqual([...slugs, ...Object.keys(HASHNODE_BASELINE.posts)].sort());
  });
});
