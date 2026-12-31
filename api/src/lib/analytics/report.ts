// GET /api/outreach/analytics/report: admin-only totals over daily rollups (today is computed live).
import { dayKey, parseReportQuery, REPORT_TOP_N, SITES, type AnalyticsReport, type CountRow, type Site } from '../../shared/analytics.js';
import type { Req, Res } from '../http.js';
import { requireAdmin } from '../outreach/auth.js';
import { error, reply } from '../outreach/respond.js';
import { rollupDay, runRetention, summarize, sumRows } from './retention.js';
import { DIMENSIONS, type AnalyticsStore, type Dimension, type Rollup } from './store.js';

const DAY_MS = 86_400_000;
const PARALLEL_DAYS = 16;

export interface ReportDeps {
  /** null when storage is not configured. */
  getStore(): Promise<AnalyticsStore | null>;
  now(): number;
  log(...a: unknown[]): void;
}

export type ReportReq = Req & { query?: URLSearchParams | string };

const toIso = (ms: number): string => new Date(ms).toISOString().slice(0, 10);

/** null for a day that has not started: nothing to read and nothing to store. */
async function loadDay(store: AnalyticsStore, site: Site, date: string, today: string): Promise<Rollup | null> {
  const day = date.replaceAll('-', '');
  if (date > today) return null;
  if (date === today) return summarize(await store.listHits(site, day));
  return (await store.getDaily(site, day)) ?? rollupDay(store, site, day);
}

export async function handleReport(req: ReportReq, deps: ReportDeps): Promise<Res> {
  const denied = requireAdmin(req);
  if (denied) return denied;

  const time = deps.now();
  const today = toIso(time);
  const query = parseReportQuery(new URLSearchParams(req.query), today);
  if (!query.ok) return error(400, query.error);
  const { site, from, to } = query.value;

  try {
    const store = await deps.getStore();
    if (!store) return error(500, 'server');

    const dates: string[] = [];
    for (let ms = Date.parse(`${from}T00:00:00Z`); toIso(ms) <= to; ms += DAY_MS) dates.push(toIso(ms));
    const sites: readonly Site[] = site === 'all' ? SITES : [site];

    const days: AnalyticsReport['days'] = [];
    const rows = Object.fromEntries(DIMENSIONS.map((d) => [d, [] as CountRow[]])) as Record<Dimension, CountRow[]>;
    for (let i = 0; i < dates.length; i += PARALLEL_DAYS) {
      const chunk = dates.slice(i, i + PARALLEL_DAYS).map(async (date) => {
        const rollups = await Promise.all(sites.map((s) => loadDay(store, s, date, today)));
        return { date, rollups: rollups.filter((r) => r !== null) };
      });
      for (const { date, rollups } of await Promise.all(chunk)) {
        const day = { date, views: 0, uniques: 0 };
        for (const rollup of rollups) {
          day.views += rollup.views;
          day.uniques += rollup.uniques;
          for (const d of DIMENSIONS) for (const row of rollup[d]) rows[d].push(row);
        }
        days.push(day);
      }
    }

    await runRetention(store, dayKey(time), undefined, (...a) => deps.log(...a));

    const top = Object.fromEntries(DIMENSIONS.map((d) => [d, sumRows(rows[d]).slice(0, REPORT_TOP_N)]));
    const report: AnalyticsReport = {
      site,
      from,
      to,
      totals: {
        views: days.reduce((n, d) => n + d.views, 0),
        uniques: days.reduce((n, d) => n + d.uniques, 0),
      },
      days,
      ...(top as Record<Dimension, CountRow[]>),
    };
    return reply(200, report);
  } catch (err) {
    const e = err as { statusCode?: number; code?: string; name?: string };
    deps.log('analytics report failed', e?.statusCode ?? e?.code ?? e?.name);
    return error(500, 'server');
  }
}
