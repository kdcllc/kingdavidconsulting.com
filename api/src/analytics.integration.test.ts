// Round trip: the real beacon (sendPageView) through the real entry point (index.ts) into in-memory
// tables and back out of the admin report. Azure and the country database are mocked.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DAILY_TABLE, HITS_TABLE, SALTS_TABLE, sendPageView, type AnalyticsReport } from './shared/analytics.js';

type Handler = (req: unknown, ctx: unknown) => Promise<{ status: number; jsonBody?: unknown }>;
type Row = Record<string, unknown> & { partitionKey: string; rowKey: string };

const DAY_D = '2026-11-10';
const DAY_D1 = '2026-11-11';
const IP_A = '203.0.113.77';
const IP_B = '198.51.100.88';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const GOOGLE = 'https://www.google.com/search?q=kdc';
const TECH = 'https://tech.kingdavidconsulting.com/some-post';

let tables: Map<string, Map<string, Row>>;
/** Every entity ever written, so deleted rows are inspected too. */
let written: Row[];
let listFilters: { table: string; filter: string }[];
let handlers: Record<string, Handler>;
let log: ReturnType<typeof vi.fn>;

const fail = (statusCode: number) => Promise.reject(Object.assign(new Error(String(statusCode)), { statusCode }));

/** Applies the PartitionKey/RowKey clauses; the rate limiter filters windowStart itself. */
function matches(row: Row, filter: string): boolean {
  return filter.split(' and ').every((clause) => {
    if (clause.startsWith('windowStart ')) return true;
    const m = /^(PartitionKey|RowKey) (eq|gt|lt) '(.*)'$/.exec(clause);
    if (!m) throw new Error(`unsupported filter: ${clause}`);
    const value = m[1] === 'PartitionKey' ? row.partitionKey : row.rowKey;
    const bound = m[3] ?? '';
    return m[2] === 'eq' ? value === bound : m[2] === 'gt' ? value > bound : value < bound;
  });
}

function tableClient(name: string) {
  const rows = tables.get(name) ?? new Map<string, Row>();
  tables.set(name, rows);
  const key = (pk: string, rk: string) => `${pk}|${rk}`;
  const put = (e: Row) => {
    written.push(structuredClone(e));
    rows.set(key(e.partitionKey, e.rowKey), structuredClone(e));
  };
  return {
    createTable: () => Promise.resolve(),
    createEntity(e: Row) {
      if (rows.has(key(e.partitionKey, e.rowKey))) return fail(409);
      put(e);
      return Promise.resolve();
    },
    upsertEntity(e: Row) {
      put(e);
      return Promise.resolve();
    },
    getEntity(pk: string, rk: string) {
      const e = rows.get(key(pk, rk));
      return e ? Promise.resolve(structuredClone(e)) : fail(404);
    },
    deleteEntity(pk: string, rk: string) {
      rows.delete(key(pk, rk));
      return Promise.resolve();
    },
    submitTransaction(actions: [string, { partitionKey: string; rowKey: string }][]) {
      for (const [, e] of actions) rows.delete(key(e.partitionKey, e.rowKey));
      return Promise.resolve();
    },
    // The SDK returns an async iterable; there is nothing to await.
    // eslint-disable-next-line @typescript-eslint/require-await
    async *listEntities({ queryOptions }: { queryOptions: { filter: string } }) {
      listFilters.push({ table: name, filter: queryOptions.filter });
      const found = [...rows.values()].filter((r) => matches(r, queryOptions.filter));
      yield* found.sort((a, b) => key(a.partitionKey, a.rowKey).localeCompare(key(b.partitionKey, b.rowKey)));
    },
  };
}

const rowsOf = (name: string): Row[] => [...(tables.get(name)?.values() ?? [])];
const saltDays = (): string[] =>
  rowsOf(SALTS_TABLE)
    .map((r) => r.rowKey)
    .sort();

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(`${DAY_D}T10:00:00Z`));
  process.env.STORAGE_CONNECTION_STRING = 'UseDevelopmentStorage=true';
  tables = new Map();
  written = [];
  listFilters = [];
  handlers = {};
  log = vi.fn();
  vi.resetModules();
  vi.doMock('@azure/functions', () => ({
    app: {
      http: (name: string, opts: { handler: Handler }) => {
        handlers[name] = opts.handler;
      },
    },
  }));
  vi.doMock('@azure/communication-email', () => ({ EmailClient: class {} }));
  vi.doMock('@azure/data-tables', () => ({
    TableClient: { fromConnectionString: (_cs: string, table: string) => tableClient(table) },
  }));
  vi.doMock('./lib/analytics/geoip.js', () => ({
    createGeoLookup: () => () => ({ country: 'US', region: 'Illinois', city: 'Chicago', lat: 41.88, lon: -87.63 }),
  }));
  await import('./index.js');
});

afterEach(() => {
  vi.useRealTimers();
  vi.doUnmock('@azure/functions');
  vi.doUnmock('@azure/communication-email');
  vi.doUnmock('@azure/data-tables');
  vi.doUnmock('./lib/analytics/geoip.js');
  delete process.env.STORAGE_CONNECTION_STRING;
});

/** The body the real beacon would send from `url`. */
function beacon(url: string, referrer: string): string {
  let body = '';
  const sent = sendPageView({
    endpoint: '/api/hit',
    location: new URL(url),
    referrer,
    width: 1280,
    send: (_endpoint, text) => {
      body = text;
      return true;
    },
  });
  expect(sent).toBe(true);
  return body;
}

async function hit(ip: string, url: string, referrer = ''): Promise<void> {
  const body = beacon(url, referrer);
  const res = await handlers.hit!(
    {
      method: 'POST',
      headers: new Headers({ origin: new URL(url).origin, 'user-agent': UA, 'x-azure-clientip': ip }),
      text: () => Promise.resolve(body),
    },
    { log },
  );
  expect(res.status).toBe(204);
}

async function report(site: string, from = DAY_D, to = DAY_D1): Promise<AnalyticsReport> {
  const principal = { identityProvider: 'aad', userId: 'u1', userDetails: 'admin@example.test', userRoles: ['admin'] };
  const res = await handlers['analytics-report']!(
    {
      method: 'GET',
      headers: new Headers({ 'x-ms-client-principal': Buffer.from(JSON.stringify(principal)).toString('base64') }),
      query: new URLSearchParams({ site, from, to }),
    },
    { log },
  );
  expect(res.status).toBe(200);
  return res.jsonBody as AnalyticsReport;
}

const MAIN = 'https://kingdavidconsulting.com';

/** Day D: 3 main hits from 2 visitors and 1 blog hit. Day D+1: 1 main hit. */
async function twoDaysOfTraffic(): Promise<void> {
  await hit(IP_A, `${MAIN}/`, GOOGLE);
  await hit(IP_A, `${MAIN}/contact`);
  await hit(IP_B, `${MAIN}/`, TECH);
  await hit(IP_A, 'https://tech.kingdavidconsulting.com/some-post');
  vi.setSystemTime(new Date(`${DAY_D1}T09:00:00Z`));
  await hit(IP_A, `${MAIN}/`);
}

describe('page view round trip', () => {
  it('reports views, daily uniques, paths and referrers per site', async () => {
    await twoDaysOfTraffic();

    const all = await report('all');
    expect(all.totals).toEqual({ views: 5, uniques: 4 });
    expect(all.days).toEqual([
      { date: DAY_D, views: 4, uniques: 3, imported: 0 },
      { date: DAY_D1, views: 1, uniques: 1, imported: 0 },
    ]);
    expect(all.paths).toEqual([
      { key: '/', views: 3 },
      { key: '/contact', views: 1 },
      { key: '/some-post', views: 1 },
    ]);
    expect(all.referrers).toEqual([
      { key: '', views: 3 },
      { key: 'tech.kingdavidconsulting.com', views: 1 },
      { key: 'www.google.com', views: 1 },
    ]);
    expect(all.countries).toEqual([{ key: 'US', views: 5 }]);
    expect(all.cities).toEqual([{ key: 'US|Illinois|Chicago|41.88|-87.63', views: 5 }]);
    expect(all.aiReferrers).toEqual([]);
    expect(all.windows).toEqual({ last7: 5, last30: 5, allTime: 1888 });

    const main = await report('main');
    expect(main.totals).toEqual({ views: 4, uniques: 3 });
    expect(main.days).toEqual([
      { date: DAY_D, views: 3, uniques: 2, imported: 0 },
      { date: DAY_D1, views: 1, uniques: 1, imported: 0 },
    ]);
    expect(main.paths).toEqual([
      { key: '/', views: 3 },
      { key: '/contact', views: 1 },
    ]);
    // The blog is another site, so its host is kept.
    expect(main.referrers).toEqual([
      { key: '', views: 2 },
      { key: 'tech.kingdavidconsulting.com', views: 1 },
      { key: 'www.google.com', views: 1 },
    ]);

    const blog = await report('blog');
    expect(blog.totals).toEqual({ views: 1, uniques: 1 });
    expect(blog.days).toEqual([
      { date: DAY_D, views: 1, uniques: 1, imported: 0 },
      { date: DAY_D1, views: 0, uniques: 0, imported: 0 },
    ]);
    expect(blog.paths).toEqual([{ key: '/some-post', views: 1 }]);
    // No manifest file in the source tree: slugs stand in for titles, and the miss is logged once.
    expect(blog.posts).toContainEqual({ slug: 'some-post', title: 'some-post', minutes: null, views: 1, allTime: 1, imported: 0 });
    expect(main).toMatchObject({ posts: [], baseline: null });
    expect(log.mock.calls.filter(([message]) => message === 'blog post manifest not loaded')).toHaveLength(1);
    expect(log).not.toHaveBeenCalledWith(expect.stringContaining('failed'), expect.anything());
  });

  it('reports the main site as the referrer of a blog page view', async () => {
    await hit(IP_A, 'https://tech.kingdavidconsulting.com/some-post', 'https://www.kingdavidconsulting.com/');
    expect((await report('blog')).referrers).toEqual([{ key: 'kingdavidconsulting.com', views: 1 }]);
  });

  it('keeps the salt of day D through D+1 and deletes it on D+2', async () => {
    await twoDaysOfTraffic();
    expect(saltDays()).toEqual(['20261110', '20261111']);

    vi.setSystemTime(new Date('2026-11-12T00:00:01Z'));
    await hit(IP_A, `${MAIN}/`);
    expect(saltDays()).toEqual(['20261111', '20261112']);
  });

  it('stores no entity containing the visitor address', async () => {
    await twoDaysOfTraffic();
    await report('all');

    expect(rowsOf(HITS_TABLE)).toHaveLength(5);
    expect(rowsOf(DAILY_TABLE).length).toBeGreaterThan(0);
    const json = JSON.stringify(written);
    expect(json).not.toContain(IP_A);
    expect(json).not.toContain(IP_B);
  });

  it('reads the rollup, not the raw hits, on a second report of a past day', async () => {
    await twoDaysOfTraffic();
    const rawReads = () => listFilters.filter((q) => q.table === HITS_TABLE && q.filter === "PartitionKey eq 'main-20261110'").length;

    const first = await report('main', DAY_D, DAY_D);
    expect(rawReads()).toBe(1);
    expect(rowsOf(DAILY_TABLE).map((r) => `${r.partitionKey}-${r.rowKey}`)).toContain('main-20261110');

    const second = await report('main', DAY_D, DAY_D);
    expect(rawReads()).toBe(1);
    expect(second).toEqual(first);
    expect(second.totals).toEqual({ views: 3, uniques: 2 });
  });
});
