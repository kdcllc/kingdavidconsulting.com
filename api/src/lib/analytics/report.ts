// GET /api/outreach/analytics/report: admin-only totals over daily rollups (today is computed live).
import {
  CROSS_SITE_REFERRERS_SINCE,
  dayKey,
  parseReportQuery,
  REPORT_CITY_TOP_N,
  REPORT_TOP_N,
  SITES,
  type AnalyticsReport,
  type BlogPostMeta,
  type CountRow,
  type PostRow,
  type ReportQuery,
  type Site,
} from '../../shared/analytics.js';
import type { Req, Res } from '../http.js';
import { requireAdmin } from '../outreach/auth.js';
import { error, reply } from '../outreach/respond.js';
import { baselineViewsOn, HASHNODE_BASELINE } from './hashnodeBaseline.js';
import { rollupDay, runRetention, summarize, sumRows } from './retention.js';
import { DIMENSIONS, type AnalyticsStore, type Dimension, type Rollup } from './store.js';

const DAY_MS = 86_400_000;
const PARALLEL_DAYS = 16;
/** Single-segment blog pages that are not articles. Only the fallback for when there is no post manifest. */
const NOT_POSTS = new Set(['archive', 'search', 'tags']);

export interface ReportDeps {
  /** null when storage is not configured. */
  getStore(): Promise<AnalyticsStore | null>;
  /** The blog post manifest, [] when it is unavailable. */
  posts(): BlogPostMeta[];
  now(): number;
  log(...a: unknown[]): void;
}

export type ReportReq = Req & { query?: URLSearchParams | string };

const toIso = (ms: number): string => new Date(ms).toISOString().slice(0, 10);
const toKey = (date: string): string => date.replaceAll('-', '');

function datesBetween(from: string, to: string): string[] {
  const dates: string[] = [];
  for (let ms = Date.parse(`${from}T00:00:00Z`); toIso(ms) <= to; ms += DAY_MS) dates.push(toIso(ms));
  return dates;
}

/**
 * Every stored rollup of the site by day key, plus the requested days that had none (rolled up and stored
 * now) and today (computed live). Days that have not started are left out.
 */
async function loadSite(store: AnalyticsStore, site: Site, dates: readonly string[], today: string): Promise<Map<string, Rollup>> {
  const todayKey = toKey(today);
  const days = new Map((await store.listDaily(site)).filter((d) => d.day < todayKey).map((d) => [d.day, d.rollup]));
  const missing = dates.filter((date) => date < today && !days.has(toKey(date))).map(toKey);
  for (let i = 0; i < missing.length; i += PARALLEL_DAYS) {
    await Promise.all(missing.slice(i, i + PARALLEL_DAYS).map(async (day) => days.set(day, await rollupDay(store, site, day))));
  }
  days.set(todayKey, summarize(await store.listHits(site, todayKey)));
  return days;
}

/** Views per slug over the `/<slug>` paths of the rollups. */
function slugViews(rollups: Iterable<Rollup>): Map<string, number> {
  const views = new Map<string, number>();
  for (const rollup of rollups) {
    for (const row of rollup.paths) {
      const slug = /^\/([^/]+)$/.exec(row.key)?.[1];
      if (slug && !NOT_POSTS.has(slug)) views.set(slug, (views.get(slug) ?? 0) + row.views);
    }
  }
  return views;
}

// All-time views per post come from the stored daily `paths` lists, which keep only each day's top paths
// (ROLLUP_TOP in store.ts); a post below that cut on some day is under-counted, which is acceptable.
function postRows(manifest: readonly BlogPostMeta[], blog: ReadonlyMap<string, Rollup>, dates: readonly string[]): PostRow[] {
  const inRange = slugViews(dates.flatMap((date) => blog.get(toKey(date)) ?? []));
  const ever = slugViews(blog.values());
  const baseline: Readonly<Record<string, number>> = HASHNODE_BASELINE.posts;
  const meta = new Map(manifest.map((post) => [post.slug, post]));
  // With a manifest, other viewed paths (a mistyped URL, a non-article page) are not articles.
  const viewed = manifest.length > 0 ? [] : ever.keys();
  const slugs = new Set([...meta.keys(), ...Object.keys(baseline), ...viewed]);
  return Array.from(slugs, (slug) => {
    const imported = Object.hasOwn(baseline, slug) ? (baseline[slug] ?? 0) : 0;
    return {
      slug,
      title: meta.get(slug)?.title ?? slug,
      minutes: meta.get(slug)?.minutes ?? null,
      views: inRange.get(slug) ?? 0,
      allTime: imported + (ever.get(slug) ?? 0),
      imported,
    };
  }).sort((a, b) => b.allTime - a.allTime || (a.slug < b.slug ? -1 : 1));
}

async function buildReport(
  store: AnalyticsStore,
  { site, from, to }: ReportQuery,
  today: string,
  manifest: () => BlogPostMeta[],
): Promise<AnalyticsReport> {
  const sites: readonly Site[] = site === 'all' ? SITES : [site];
  const withBlog = sites.includes('blog');
  const daysAgo = (n: number) => toIso(Date.parse(`${today}T00:00:00Z`) - n * DAY_MS);
  const range = datesBetween(from, to);
  const last30 = datesBetween(daysAgo(29), today);
  // Raw hits are kept 90 days, so every retained day without a rollup is rolled up and counted in all-time.
  const last90 = datesBetween(daysAgo(89), today);
  const wanted = [...new Set([...range, ...last90])];
  const loaded = await Promise.all(sites.map(async (s) => ({ site: s, days: await loadSite(store, s, wanted, today) })));

  const rollupsOn = (date: string) => loaded.flatMap(({ days }) => days.get(toKey(date)) ?? []);
  const importedOn = (date: string) => (withBlog ? baselineViewsOn(date) : 0);
  const viewsOn = (date: string) => rollupsOn(date).reduce((n, r) => n + r.views, importedOn(date));

  const rows = Object.fromEntries(DIMENSIONS.map((d) => [d, [] as CountRow[]])) as Record<Dimension, CountRow[]>;
  const days = range.map((date) => {
    const day = { date, views: viewsOn(date), uniques: 0, imported: importedOn(date) };
    for (const rollup of rollupsOn(date)) {
      day.uniques += rollup.uniques;
      for (const d of DIMENSIONS) for (const row of rollup[d]) rows[d].push(row);
    }
    return day;
  });
  const top = Object.fromEntries(DIMENSIONS.map((d) => [d, sumRows(rows[d]).slice(0, d === 'cities' ? REPORT_CITY_TOP_N : REPORT_TOP_N)]));

  const stored = loaded.flatMap(({ days }) => [...days.values()]).reduce((n, r) => n + r.views, 0);
  const sumViews = (dates: readonly string[]) => dates.reduce((n, date) => n + viewsOn(date), 0);
  const blog = loaded.find((l) => l.site === 'blog')?.days;
  const { source, through, allTime } = HASHNODE_BASELINE;

  return {
    site,
    from,
    to,
    totals: {
      views: days.reduce((n, d) => n + d.views, 0),
      uniques: days.reduce((n, d) => n + d.uniques, 0),
    },
    days,
    windows: {
      last7: sumViews(last30.slice(-7)),
      last30: sumViews(last30),
      allTime: stored + (withBlog ? allTime : 0),
    },
    ...(top as Record<Dimension, CountRow[]>),
    posts: blog ? postRows(manifest(), blog, range) : [],
    referrersSince: CROSS_SITE_REFERRERS_SINCE,
    baseline: withBlog ? { source, through, allTime } : null,
  };
}

export async function handleReport(req: ReportReq, deps: ReportDeps): Promise<Res> {
  const denied = requireAdmin(req);
  if (denied) return denied;

  const time = deps.now();
  const today = toIso(time);
  const query = parseReportQuery(new URLSearchParams(req.query), today);
  if (!query.ok) return error(400, query.error);

  try {
    const store = await deps.getStore();
    if (!store) return error(500, 'server');

    // Before reading, so the rollups retention writes are counted in this report.
    await runRetention(store, dayKey(time), undefined, (...a) => deps.log(...a));
    return reply(200, await buildReport(store, query.value, today, () => deps.posts()));
  } catch (err) {
    const e = err as { statusCode?: number; code?: string; name?: string };
    deps.log('analytics report failed', e?.statusCode ?? e?.code ?? e?.name);
    return error(500, 'server');
  }
}
