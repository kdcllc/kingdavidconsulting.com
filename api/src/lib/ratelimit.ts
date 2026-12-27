// Table-backed fixed-window rate limiter. Type-only SDK import: `table` is a TableClient subset.

import type { TableClient } from '@azure/data-tables';

export const RATE_WINDOW_MS = 3600000;
const RATE_LIMIT = 5;
const PK = 'rl';
const CLEAN_MAX = 25;

type NumLike = number | { value: number } | undefined;

// Parameter types follow TableClient. Returned rows are declared here: the SDK's generic entity result does not know `count` or `windowStart`.
type TableKeys = Parameters<TableClient['upsertEntity']>[0];

export interface TableLike {
  getEntity(...a: Parameters<TableClient['getEntity']>): Promise<{ count?: NumLike }>;
  upsertEntity(entity: TableKeys & Record<string, unknown>, mode?: Parameters<TableClient['upsertEntity']>[1]): Promise<unknown>;
  deleteEntity(...a: Parameters<TableClient['deleteEntity']>): Promise<unknown>;
  listEntities(
    options: { queryOptions: { filter: string } } & Parameters<TableClient['listEntities']>[0],
  ): AsyncIterable<Partial<TableKeys> & { windowStart?: NumLike }>;
}

export interface Limiter {
  check(key: string): Promise<boolean>;
}

const num = (v: unknown): number => Number(v && typeof v === 'object' && 'value' in v ? v.value : v);
// Epoch milliseconds exceed Int32, which the Tables SDK would pick for a plain integer.
const dbl = (n: number) => ({ value: n, type: 'Double' });

async function cleanup(table: TableLike, cutoff: number, max: number): Promise<number> {
  const filter = `PartitionKey eq '${PK}' and windowStart lt ${cutoff}.0`;
  let n = 0;
  for await (const e of table.listEntities({ queryOptions: { filter } })) {
    if (num(e.windowStart) >= cutoff) continue;
    await table.deleteEntity(e.partitionKey ?? PK, e.rowKey ?? '');
    n += 1;
    if (n >= max) break;
  }
  return n;
}

export function createRateLimiter(opts: {
  table: TableLike;
  now: () => number;
  limit?: number;
  windowMs?: number;
  log?: (...a: unknown[]) => void;
}): Limiter {
  const { table, now, log } = opts;
  const limit = opts.limit ?? RATE_LIMIT;
  const windowMs = opts.windowMs ?? RATE_WINDOW_MS;
  return {
    async check(key) {
      try {
        const t = Math.floor(Number(now()));
        const windowStart = t - (t % windowMs);
        const rowKey = `${key}-${windowStart}`;
        let count = 0;
        try {
          const e = await table.getEntity(PK, rowKey);
          count = num(e.count) || 0;
        } catch (err) {
          if ((err as { statusCode?: number })?.statusCode !== 404) throw err;
        }
        if (count >= limit) return false;
        await table.upsertEntity({ partitionKey: PK, rowKey, count: count + 1, windowStart: dbl(windowStart) }, 'Replace');
        try {
          await cleanup(table, windowStart - windowMs, CLEAN_MAX);
        } catch {
          // best effort
        }
        return true;
      } catch (err) {
        const e = err as { statusCode?: number; code?: string; name?: string };
        log?.('ratelimit table error; failing open', e?.statusCode ?? e?.code ?? e?.name);
        return true;
      }
    },
  };
}
