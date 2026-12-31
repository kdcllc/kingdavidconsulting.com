// Feature round trip without the Functions host: handleHit -> in-memory tables -> handleReport.
// Storage, geo lookup, salt, rate limit and clock are all fakes; nothing touches the network.
import { describe, expect, it } from 'vitest';
import { parseBlogPostsManifest, type AnalyticsReport } from '../../shared/analytics.js';
import { handleHit, type HitDeps } from './hit.js';
import { handleReport } from './report.js';
import { createAnalyticsStore, type TableLike } from './store.js';

type Row = Record<string, unknown> & { partitionKey: string; rowKey: string };

const NOW = Date.parse('2026-12-31T12:00:00Z');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const BLOG = 'https://tech.kingdavidconsulting.com';
const MAIN = 'https://kingdavidconsulting.com';
const CHICAGO = { country: 'US', region: 'Illinois', city: 'Chicago', lat: 41.881, lon: -87.629 };

// Baseline daily views: 2026-12-25..31 sum to 56, and 12-02..31 to 186.
const BASE_7 = 56;
const BASE_30 = 186;
const BASE_ALL = 1883;

function memoryTable(): TableLike {
  const rows = new Map<string, Row>();
  const key = (pk: string, rk: string) => `${pk}|${rk}`;
  const put = (e: Row) => void rows.set(key(e.partitionKey, e.rowKey), structuredClone(e));
  return {
    createEntity: (e) => Promise.resolve(put(e)),
    upsertEntity: (e) => Promise.resolve(put(e)),
    getEntity(pk, rk) {
      const row = rows.get(key(pk, rk));
      return row ? Promise.resolve(row) : Promise.reject(Object.assign(new Error('missing'), { statusCode: 404 }));
    },
    // eslint-disable-next-line @typescript-eslint/require-await
    async *listEntities({ queryOptions: { filter } }) {
      const clauses = filter.split(' and ').map((c) => {
        const m = /^PartitionKey (eq|gt|lt) '(.*)'$/.exec(c);
        if (!m) throw new Error(`unsupported filter: ${c}`);
        return [m[1], m[2] ?? ''] as const;
      });
      yield* [...rows.values()].filter((r) =>
        clauses.every(([op, v]) => (op === 'eq' ? r.partitionKey === v : op === 'gt' ? r.partitionKey > v : r.partitionKey < v)),
      );
    },
    submitTransaction: () => Promise.resolve(),
  };
}

/** Two blog hits on 12-30, one blog and one main hit on 12-31, then the reports. */
async function traffic() {
  const store = createAnalyticsStore({ hits: memoryTable(), daily: memoryTable() });
  const logged: unknown[][] = [];
  let now = NOW;
  const deps: HitDeps = {
    store,
    geo: () => CHICAGO,
    salt: (day) => Promise.resolve(`salt-${day}`),
    limiter: { check: () => Promise.resolve(true) },
    now: () => now,
    log: (...a) => void logged.push(a),
    retention: () => Promise.resolve(),
  };
  const hit = async (origin: string, p: string, r?: string) => {
    const res = await handleHit(
      { method: 'POST', headers: { origin, 'user-agent': UA, 'x-azure-clientip': '203.0.113.9' }, text: JSON.stringify({ p, r, w: 1280 }) },
      deps,
    );
    expect(res.status).toBe(204);
  };

  now = NOW - 86_400_000;
  await hit(BLOG, '/why-i-built-agent-kit', 'https://chatgpt.com/c/abc');
  await hit(BLOG, '/a-new-post');
  now = NOW;
  await hit(BLOG, '/a-new-post', 'https://www.google.com/');
  await hit(MAIN, '/contact');

  const searchIndex = JSON.stringify([
    { url: '/why-i-built-agent-kit', title: 'Why I built Agent Kit', minutes: 6, date: '2026-11-01', tags: ['ai'], text: 'body' },
    { url: '/a-new-post', title: 'A new post', minutes: 3, date: '2026-12-30', tags: [], text: 'body' },
  ]);
  const manifest = parseBlogPostsManifest(searchIndex);
  const report = async (site: string): Promise<AnalyticsReport> => {
    const principal = { identityProvider: 'aad', userId: 'u', userDetails: 'admin@example.test', userRoles: ['admin'] };
    const res = await handleReport(
      {
        method: 'GET',
        headers: { 'x-ms-client-principal': Buffer.from(JSON.stringify(principal)).toString('base64') },
        query: new URLSearchParams({ site, from: '2026-12-25', to: '2026-12-31' }),
      },
      { getStore: () => Promise.resolve(store), posts: () => manifest, now: () => NOW, log: (...a) => void logged.push(a) },
    );
    expect(res.status).toBe(200);
    return res.jsonBody as AnalyticsReport;
  };
  return { report, logged };
}

describe('analytics feature round trip', () => {
  it.each([
    ['blog', 3, ['/a-new-post', '/why-i-built-agent-kit']],
    ['all', 4, ['/a-new-post', '/contact', '/why-i-built-agent-kit']],
  ])('reports cities, AI referrals, baseline windows and articles for %s', async (site, views, paths) => {
    const { report, logged } = await traffic();
    const result = await report(site);

    expect(result.cities).toEqual([{ key: 'US|Illinois|Chicago|41.88|-87.63', views }]);
    expect(result.aiReferrers).toEqual([{ key: 'ChatGPT', views: 1 }]);
    expect(result.paths.map((r) => r.key)).toEqual(paths);
    expect(result.windows).toEqual({ last7: BASE_7 + views, last30: BASE_30 + views, allTime: BASE_ALL + views });
    expect(result.totals.views).toBe(BASE_7 + views);
    expect(result.days.at(-1)).toMatchObject({ date: '2026-12-31', imported: 7, views: 7 + views - 2 });
    expect(result.baseline).toEqual({ source: 'hashnode', through: '2026-12-31', allTime: BASE_ALL });

    // Manifest title and read time joined to baseline history plus counted views.
    expect(result.posts).toContainEqual({
      slug: 'why-i-built-agent-kit',
      title: 'Why I built Agent Kit',
      minutes: 6,
      views: 1,
      allTime: 16,
      imported: 15,
    });
    expect(result.posts).toContainEqual({ slug: 'a-new-post', title: 'A new post', minutes: 3, views: 2, allTime: 2, imported: 0 });
    // Single-segment main-site paths are not articles.
    expect(result.posts.map((p) => p.slug)).not.toContain('contact');
    expect(logged).toEqual([]);
  });
});
