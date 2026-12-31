// Daily rollups and raw-hit retention. SWA managed APIs have no timer triggers, so callers drive both.
import { dayKey, type CountRow, type HitEntity, type Site } from '../../shared/analytics.js';
import { DIMENSIONS, type AnalyticsStore, type Dimension, type Rollup } from './store.js';

const RETAIN_DAYS = 90;
const DAY_MS = 86_400_000;

const FIELD: Record<Dimension, (e: HitEntity) => string> = {
  paths: (e) => e.path,
  referrers: (e) => e.refHost,
  countries: (e) => e.country,
  devices: (e) => e.device,
  browsers: (e) => e.browser,
  os: (e) => e.os,
  utmSources: (e) => e.utmSource,
};

/** Sum rows by key, sorted by views descending then key ascending. */
export function sumRows(rows: Iterable<CountRow>): CountRow[] {
  const totals = new Map<string, number>();
  for (const { key, views } of rows) totals.set(key, (totals.get(key) ?? 0) + views);
  return Array.from(totals, ([key, views]) => ({ key, views })).sort((a, b) => b.views - a.views || (a.key < b.key ? -1 : 1));
}

/** One site's day computed from its raw hits. */
export function summarize(hits: readonly HitEntity[]): Rollup {
  const lists = Object.fromEntries(DIMENSIONS.map((d) => [d, sumRows(hits.map((e) => ({ key: FIELD[d](e), views: 1 })))]));
  return {
    views: hits.length,
    uniques: new Set(hits.map((e) => e.visitor)).size,
    ...(lists as Record<Dimension, CountRow[]>),
  };
}

export async function rollupDay(store: AnalyticsStore, site: Site, day: string): Promise<Rollup> {
  const rollup = summarize(await store.listHits(site, day));
  await store.putDaily(site, day, rollup);
  return rollup;
}

/**
 * Remove up to `max` raw partitions older than 90 days, oldest first, each only once its rollup exists.
 * Returns the number removed. Never throws.
 */
export async function runRetention(
  store: AnalyticsStore,
  todayKey: string,
  max = 7,
  log: (...a: unknown[]) => void = () => {},
): Promise<number> {
  const fail = (operation: string, err: unknown): void => {
    const e = err as { statusCode?: number; code?: string; name?: string };
    log(`${operation} failed`, e?.statusCode ?? e?.code ?? e?.name);
  };
  let removed = 0;
  try {
    const today = Date.parse(`${todayKey.slice(0, 4)}-${todayKey.slice(4, 6)}-${todayKey.slice(6)}T00:00:00Z`);
    for (const { site, day } of await store.listOldPartitions(dayKey(today - RETAIN_DAYS * DAY_MS), max)) {
      try {
        if (!(await store.getDaily(site, day))) await rollupDay(store, site, day);
        await store.deleteHits(site, day);
        removed += 1;
      } catch (err) {
        fail('retention partition', err);
      }
    }
  } catch (err) {
    fail('retention listing', err);
  }
  return removed;
}
