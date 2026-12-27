import { describe, expect, it, vi } from 'vitest';
import { RATE_WINDOW_MS, createRateLimiter, type TableLike } from './ratelimit.js';
import { hashIp } from './ip.js';

function fakeTable() {
  const rows = new Map<string, Record<string, unknown>>();
  const table: TableLike = {
    getEntity(_pk, rk) {
      const r = rows.get(rk);
      if (!r) return Promise.reject(Object.assign(new Error('nf'), { statusCode: 404 }));
      return Promise.resolve(r);
    },
    upsertEntity(e) {
      rows.set(e.rowKey, e);
      return Promise.resolve();
    },
    deleteEntity(_pk, rk) {
      rows.delete(rk);
      return Promise.resolve();
    },
    async *listEntities() {
      await Promise.resolve();
      for (const r of [...rows.values()]) yield r;
    },
  };
  return { rows, table };
}

describe('rate limiter', () => {
  it('allows under the limit and blocks at 5', async () => {
    const { table } = fakeTable();
    const lim = createRateLimiter({ table, now: () => 1000 });
    for (let i = 0; i < 5; i++) expect(await lim.check('k')).toBe(true);
    expect(await lim.check('k')).toBe(false);
    expect(await lim.check('other')).toBe(true);
  });
  it('rolls over into a new window and cleans old rows', async () => {
    const { table, rows } = fakeTable();
    let t = 1000;
    const lim = createRateLimiter({ table, now: () => t });
    for (let i = 0; i < 5; i++) await lim.check('k');
    expect(await lim.check('k')).toBe(false);
    t = RATE_WINDOW_MS + 5;
    expect(await lim.check('k')).toBe(true);
    t = RATE_WINDOW_MS * 3 + 5;
    expect(await lim.check('k')).toBe(true);
    expect([...rows.keys()].some((k) => k.endsWith('-0'))).toBe(false);
    expect(rows.get(`k-${RATE_WINDOW_MS * 3}`)?.partitionKey).toBe('rl');
  });
  it('fails open and logs only the code on table errors', async () => {
    const log = vi.fn();
    const table = {
      getEntity: () => {
        return Promise.reject(Object.assign(new Error('secret detail'), { statusCode: 503 }));
      },
    } as unknown as TableLike;
    const lim = createRateLimiter({ table, now: () => 1, log });
    expect(await lim.check('k')).toBe(true);
    expect(log).toHaveBeenCalledWith('ratelimit table error; failing open', 503);
  });
  it('builds an integer window and filter from a fractional now', async () => {
    const { table, rows } = fakeTable();
    const filters: string[] = [];
    table.listEntities = async function* (options) {
      await Promise.resolve();
      filters.push(options.queryOptions.filter);
      yield* [];
    };
    expect(await createRateLimiter({ table, now: () => RATE_WINDOW_MS * 3 + 0.5 }).check('k')).toBe(true);
    expect([...rows.keys()]).toEqual([`k-${RATE_WINDOW_MS * 3}`]);
    expect(filters).toEqual([`PartitionKey eq 'rl' and windowStart lt ${RATE_WINDOW_MS * 2}.0`]);
  });
  it('floors now before computing a fractional window', async () => {
    const { table, rows } = fakeTable();
    expect(await createRateLimiter({ table, now: () => 1000.7, windowMs: 0.5 }).check('k')).toBe(true);
    const [rowKey] = [...rows.keys()];
    expect(rowKey).toMatch(/-1000$/);
    expect(rowKey).not.toContain('1000.5');
  });
  it('ignores cleanup errors', async () => {
    const { table } = fakeTable();
    table.listEntities = () => {
      throw new Error('x');
    };
    expect(await createRateLimiter({ table, now: () => 1 }).check('k')).toBe(true);
  });
});

describe('hashIp', () => {
  it('is a salted sha256 hex that hides the ip', () => {
    const h = hashIp('1.2.3.4', 'salt');
    expect(h).toMatch(/^[0-9a-f]{64}$/);
    expect(h).not.toContain('1.2.3.4');
    expect(hashIp('1.2.3.4', 'other')).not.toBe(h);
    expect(hashIp('1.2.3.4', 'salt')).toBe(h);
  });
});
