import { describe, expect, it, vi } from 'vitest';
import { NONCE_CLEAN_MAX, createNonceStore, type NonceTableLike } from './nonces.js';

const N1 = 'abcdefghijklmnop';
const N2 = 'ABCDEFGHIJKLMNOP-_12';

function fakeTable() {
  const rows = new Map<string, Record<string, unknown>>();
  const calls = { create: 0, list: 0, delete: 0 };
  const filters: string[] = [];
  const table: NonceTableLike = {
    createEntity(e) {
      calls.create += 1;
      const k = e.rowKey;
      if (rows.has(k)) return Promise.reject(Object.assign(new Error('exists'), { statusCode: 409 }));
      rows.set(k, e);
      return Promise.resolve();
    },
    deleteEntity(_pk, rk) {
      calls.delete += 1;
      rows.delete(rk);
      return Promise.resolve();
    },
    async *listEntities(options) {
      await Promise.resolve();
      calls.list += 1;
      filters.push(options.queryOptions.filter);
      for (const r of [...rows.values()]) yield r;
    },
  };
  return { rows, table, calls, filters };
}

describe('nonce store', () => {
  it('returns fresh then reused for the same nonce', async () => {
    const { table } = fakeTable();
    const s = createNonceStore({ table, now: () => 1000 });
    expect(await s.consume(N1, 5000)).toBe('fresh');
    expect(await s.consume(N1, 5000)).toBe('reused');
    expect(await s.consume(N2, 5000)).toBe('fresh');
  });

  it('rejects malformed nonces without touching the table', async () => {
    const { table, calls } = fakeTable();
    const s = createNonceStore({ table, now: () => 1000 });
    for (const bad of ['short', 'a'.repeat(65), 'abcdefghijklmnop!', 'abcdefghijklmn p', '']) {
      expect(await s.consume(bad, 5000)).toBe('reused');
    }
    expect(calls).toEqual({ create: 0, list: 0, delete: 0 });
  });

  it('writes the exact entity shape with a Double expiresAt', async () => {
    const { table, rows } = fakeTable();
    await createNonceStore({ table, now: () => 1 }).consume(N1, 1234567890123);
    expect(rows.get(N1)).toEqual({
      partitionKey: 'n',
      rowKey: N1,
      expiresAt: { value: 1234567890123, type: 'Double' },
    });
  });

  it('treats a 409 as reused', async () => {
    const table = {
      createEntity: () => {
        return Promise.reject(Object.assign(new Error('conflict'), { statusCode: 409 }));
      },
    } as unknown as NonceTableLike;
    expect(await createNonceStore({ table, now: () => 1 }).consume(N1, 5)).toBe('reused');
  });

  it('returns error on other failures and logs without the nonce', async () => {
    const log = vi.fn();
    const table = {
      createEntity: () => {
        return Promise.reject(Object.assign(new Error(`secret ${N1}`), { statusCode: 503 }));
      },
    } as unknown as NonceTableLike;
    expect(await createNonceStore({ table, now: () => 1, log }).consume(N1, 5)).toBe('error');
    expect(log).toHaveBeenCalledWith('nonce table error', 503);
    expect(JSON.stringify(log.mock.calls)).not.toContain(N1);
  });

  it.each([
    ['code', { name: undefined, code: 'ECONNRESET' }, 'ECONNRESET'],
    ['name', { name: 'RestError' }, 'RestError'],
  ])('logs the %s of an error that has nothing else', async (_field, failure, logged) => {
    const log = vi.fn();
    const table = {
      createEntity: () => {
        return Promise.reject(Object.assign(new Error('x'), failure));
      },
    } as unknown as NonceTableLike;
    expect(await createNonceStore({ table, now: () => 1, log }).consume(N1, 5)).toBe('error');
    expect(log).toHaveBeenCalledWith('nonce table error', logged);
  });

  it('cleanup unwraps and deletes an expired { value } row', async () => {
    const { table, rows } = fakeTable();
    rows.set('old-obj-aaaaaaaaaa', { partitionKey: 'n', rowKey: 'old-obj-aaaaaaaaaa', expiresAt: { value: 500 } });
    expect(await createNonceStore({ table, now: () => 1000 }).consume(N1, 5000)).toBe('fresh');
    expect(rows.has('old-obj-aaaaaaaaaa')).toBe(false);
  });

  it('cleanup floors a fractional now before building the filter', async () => {
    const { table, filters } = fakeTable();
    expect(await createNonceStore({ table, now: () => 1000.75 }).consume(N1, 5000)).toBe('fresh');
    expect(filters).toEqual(["PartitionKey eq 'n' and expiresAt lt 1000.0"]);
  });

  it('cleanup deletes only expired rows', async () => {
    const { table, rows, calls } = fakeTable();
    rows.set('old-one-aaaaaaaaaa', { partitionKey: 'n', rowKey: 'old-one-aaaaaaaaaa', expiresAt: 500 });
    rows.set('live-one-aaaaaaaaa', { partitionKey: 'n', rowKey: 'live-one-aaaaaaaaa', expiresAt: { value: 9000 } });
    expect(await createNonceStore({ table, now: () => 1000 }).consume(N1, 5000)).toBe('fresh');
    expect(rows.has('old-one-aaaaaaaaaa')).toBe(false);
    expect(rows.has('live-one-aaaaaaaaa')).toBe(true);
    expect(rows.has(N1)).toBe(true);
    expect(calls.delete).toBe(1);
  });

  it('cleanup keeps rows expiring exactly at now (strict less-than)', async () => {
    const { table, rows, calls } = fakeTable();
    rows.set('edge-plain-aaaaaaaa', { partitionKey: 'n', rowKey: 'edge-plain-aaaaaaaa', expiresAt: 1000 });
    rows.set('edge-obj-aaaaaaaaa', { partitionKey: 'n', rowKey: 'edge-obj-aaaaaaaaa', expiresAt: { value: 1000 } });
    rows.set('below-aaaaaaaaaaaa', { partitionKey: 'n', rowKey: 'below-aaaaaaaaaaaa', expiresAt: 999 });
    expect(calls.list).toBe(0);
    expect(await createNonceStore({ table, now: () => 1000 }).consume(N1, 5000)).toBe('fresh');
    expect(calls.list).toBe(1);
    expect(rows.has('edge-plain-aaaaaaaa')).toBe(true);
    expect(rows.has('edge-obj-aaaaaaaaa')).toBe(true);
    expect(rows.has('below-aaaaaaaaaaaa')).toBe(false);
    expect(calls.delete).toBe(1);
  });

  it('cleanup queries with the exact filter', async () => {
    const { table, filters } = fakeTable();
    expect(await createNonceStore({ table, now: () => 1000 }).consume(N1, 5000)).toBe('fresh');
    expect(filters).toEqual(["PartitionKey eq 'n' and expiresAt lt 1000.0"]);
  });

  it('cleanup stops at the max', async () => {
    const { table, rows, calls } = fakeTable();
    for (let i = 0; i < 40; i++) {
      const k = `expired-row-${String(i).padStart(4, '0')}`;
      rows.set(k, { partitionKey: 'n', rowKey: k, expiresAt: 1 });
    }
    expect(await createNonceStore({ table, now: () => 1000 }).consume(N1, 5000)).toBe('fresh');
    expect(calls.delete).toBe(NONCE_CLEAN_MAX);
    expect(rows.size).toBe(40 - NONCE_CLEAN_MAX + 1);
  });

  it('cleanup failure does not affect fresh', async () => {
    const { table } = fakeTable();
    table.listEntities = () => {
      throw new Error('x');
    };
    expect(await createNonceStore({ table, now: () => 1 }).consume(N1, 5)).toBe('fresh');
  });
});
