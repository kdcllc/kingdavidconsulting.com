import { describe, expect, it, vi } from 'vitest';
import type { AnalyticsReport, HitEntity } from '../../shared/analytics.js';
import { handleReport, type ReportDeps, type ReportReq } from './report.js';
import type { AnalyticsStore, Rollup } from './store.js';

const hit = (visitor: string, path: string) =>
  ({ path, visitor, refHost: '', country: 'US', device: 'desktop', browser: 'Chrome', os: 'Linux', utmSource: '' }) as HitEntity;

function setup() {
  const hits: Record<string, HitEntity[]> = {
    'main-20261209': [hit('a', '/'), hit('a', '/')],
    'blog-20261209': [hit('a', '/')],
    'main-20261210': [hit('b', '/today')],
  };
  const daily = new Map<string, Rollup>();
  const store = {
    addHit: vi.fn(() => Promise.resolve()),
    listHits: vi.fn((site: string, day: string) => Promise.resolve(hits[`${site}-${day}`] ?? [])),
    getDaily: vi.fn((site: string, day: string) => Promise.resolve(daily.get(`${site}-${day}`) ?? null)),
    putDaily: vi.fn((site: string, day: string, r: Rollup) => Promise.resolve(void daily.set(`${site}-${day}`, r))),
    listOldPartitions: vi.fn(() => Promise.resolve([])),
    deleteHits: vi.fn(() => Promise.resolve()),
  } satisfies AnalyticsStore;
  const deps: ReportDeps = { getStore: () => Promise.resolve(store), now: () => Date.parse('2026-12-10T12:00:00Z'), log: vi.fn() };
  return { store, deps };
}

const principal = (roles: string[]) => ({ 'x-ms-client-principal': Buffer.from(JSON.stringify({ userRoles: roles })).toString('base64') });
const admin = (query: string): ReportReq => ({ method: 'GET', headers: principal(['admin']), query: new URLSearchParams(query) });
const RANGE = 'from=2026-12-09&to=2026-12-11';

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
      { date: '2026-12-09', views: 3, uniques: 2 },
      { date: '2026-12-10', views: 1, uniques: 1 },
      { date: '2026-12-11', views: 0, uniques: 0 },
    ]);
    expect(report.paths).toEqual([
      { key: '/', views: 3 },
      { key: '/today', views: 1 },
    ]);
    expect(store.putDaily.mock.calls.map((c) => `${c[0]}-${c[1]}`)).toEqual(['main-20261209', 'blog-20261209']);
    expect(store.listOldPartitions).toHaveBeenCalledTimes(1);
  });

  it('reads a rolled-up past day from storage on the second call and keeps today live', async () => {
    const { deps, store } = setup();
    await handleReport(admin(`site=main&${RANGE}`), deps);
    store.listHits.mockClear();
    const res = await handleReport(admin(`site=main&${RANGE}`), deps);
    expect((res.jsonBody as AnalyticsReport).totals.views).toBe(3);
    expect(store.listHits.mock.calls).toEqual([['main', '20261210']]);
  });

  it('caps each dimension at 50 rows', async () => {
    const { deps, store } = setup();
    store.listHits.mockResolvedValue(Array.from({ length: 51 }, (_, i) => hit('a', `/${i}`)));
    const res = await handleReport(admin('site=main&from=2026-12-10&to=2026-12-10'), deps);
    expect((res.jsonBody as AnalyticsReport).paths).toHaveLength(50);
  });

  it('answers 500 server on a store error or without storage', async () => {
    const { deps, store } = setup();
    store.getDaily.mockRejectedValueOnce(Object.assign(new Error('x'), { statusCode: 503 }));
    const failed = { status: 500, jsonBody: { error: 'server' }, headers: { 'Cache-Control': 'no-store' } };
    expect(await handleReport(admin(RANGE), deps)).toMatchObject(failed);
    expect(await handleReport(admin(RANGE), { ...deps, getStore: () => Promise.resolve(null) })).toMatchObject(failed);
  });
});
