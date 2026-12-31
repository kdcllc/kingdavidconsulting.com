// Table storage for raw hits and daily rollups. Type-only SDK import: the tables are TableClient subsets.
import type { TableClient } from '@azure/data-tables';
import { SITES, type CountRow, type HitEntity, type Site } from '../../shared/analytics.js';

export const DIMENSIONS = ['paths', 'referrers', 'countries', 'devices', 'browsers', 'os', 'utmSources', 'cities', 'aiReferrers'] as const;
export type Dimension = (typeof DIMENSIONS)[number];

/** One site's day: totals plus one count list per dimension, largest first. */
export type Rollup = { views: number; uniques: number } & Record<Dimension, CountRow[]>;

const ROLLUP_TOP = 200;
// A string property holds 64 KiB of UTF-16.
const PROPERTY_CHARS = 32 * 1024;
const BATCH = 100;

export interface TableLike {
  createEntity(entity: Parameters<TableClient['createEntity']>[0]): Promise<unknown>;
  getEntity(partitionKey: string, rowKey: string): Promise<object>;
  upsertEntity(entity: Parameters<TableClient['upsertEntity']>[0] & Record<string, unknown>, mode: 'Replace'): Promise<unknown>;
  listEntities(options: { queryOptions: { filter: string } }): AsyncIterable<object>;
  submitTransaction(actions: Parameters<TableClient['submitTransaction']>[0]): Promise<unknown>;
}

export interface AnalyticsStore {
  addHit(e: HitEntity): Promise<void>;
  listHits(site: Site, day: string): Promise<HitEntity[]>;
  getDaily(site: Site, day: string): Promise<Rollup | null>;
  /** Every stored rollup of the site, read with one partition query. */
  listDaily(site: Site): Promise<{ day: string; rollup: Rollup }[]>;
  putDaily(site: Site, day: string, rollup: Rollup): Promise<void>;
  /** Raw partitions of days before `before` (`yyyyMMdd`), oldest first, at most `max`. */
  listOldPartitions(before: string, max: number): Promise<{ site: Site; day: string }[]>;
  deleteHits(site: Site, day: string): Promise<void>;
}

function pack(rows: CountRow[]): string {
  const kept = rows.slice(0, ROLLUP_TOP);
  let text = JSON.stringify(kept);
  while (text.length > PROPERTY_CHARS) {
    kept.pop();
    text = JSON.stringify(kept);
  }
  return text;
}

// Rows stored before a dimension existed lack its column and read as []. They are not recomputed, because
// their raw hits may already be deleted.
function toRollup(row: Record<string, unknown>): Rollup {
  const lists = Object.fromEntries(DIMENSIONS.map((d) => [d, JSON.parse((row[d] as string | undefined) ?? '[]') as CountRow[]]));
  return { views: Number(row.views), uniques: Number(row.uniques), ...(lists as Record<Dimension, CountRow[]>) };
}

export function createAnalyticsStore({ hits, daily }: { hits: TableLike; daily: TableLike }): AnalyticsStore {
  const partition = (filter: string) => hits.listEntities({ queryOptions: { filter } }) as AsyncIterable<HitEntity>;

  async function listHits(site: Site, day: string): Promise<HitEntity[]> {
    const out: HitEntity[] = [];
    for await (const e of partition(`PartitionKey eq '${site}-${day}'`)) out.push(e);
    return out;
  }

  /** The first partition key strictly between the bounds; rows come back ordered by partition key. */
  async function nextPartition(after: string, upper: string): Promise<string | null> {
    for await (const { partitionKey } of partition(`PartitionKey gt '${after}' and PartitionKey lt '${upper}'`)) {
      if (partitionKey > after && partitionKey < upper) return partitionKey;
    }
    return null;
  }

  return {
    async addHit(e) {
      await hits.createEntity(e);
    },
    listHits,
    async getDaily(site, day) {
      let row: Record<string, unknown>;
      try {
        row = (await daily.getEntity(site, day)) as Record<string, unknown>;
      } catch (err) {
        if ((err as { statusCode?: number }).statusCode === 404) return null;
        throw err;
      }
      return toRollup(row);
    },
    async listDaily(site) {
      const out: { day: string; rollup: Rollup }[] = [];
      for await (const row of daily.listEntities({ queryOptions: { filter: `PartitionKey eq '${site}'` } })) {
        out.push({ day: (row as { rowKey: string }).rowKey, rollup: toRollup(row as Record<string, unknown>) });
      }
      return out;
    },
    async putDaily(site, day, rollup) {
      const lists = Object.fromEntries(DIMENSIONS.map((d) => [d, pack(rollup[d])]));
      await daily.upsertEntity({ partitionKey: site, rowKey: day, views: rollup.views, uniques: rollup.uniques, ...lists }, 'Replace');
    },
    async listOldPartitions(before, max) {
      const found: { site: Site; day: string }[] = [];
      for (const site of SITES) {
        let after = `${site}-`;
        for (let n = 0; n < max; n++) {
          const next = await nextPartition(after, `${site}-${before}`);
          if (!next) break;
          found.push({ site, day: next.slice(site.length + 1) });
          after = next;
        }
      }
      return found.sort((a, b) => a.day.localeCompare(b.day)).slice(0, max);
    },
    async deleteHits(site, day) {
      const rows = await listHits(site, day);
      for (let i = 0; i < rows.length; i += BATCH) {
        await hits.submitTransaction(rows.slice(i, i + BATCH).map(({ partitionKey, rowKey }) => ['delete', { partitionKey, rowKey }]));
      }
    },
  };
}
