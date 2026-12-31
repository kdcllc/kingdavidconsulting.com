import { describe, expect, it, vi } from 'vitest';
import { createSaltProvider, type SaltTableLike } from './salt.js';

const fail = (statusCode: number) => Object.assign(new Error('x'), { statusCode });

function fakeTable(initial: Record<string, string> = {}) {
  const rows = new Map(Object.entries(initial));
  const table = {
    getEntity: vi.fn((_pk: string, rk: string) => (rows.has(rk) ? Promise.resolve({ salt: rows.get(rk) }) : Promise.reject(fail(404)))),
    createEntity: vi.fn((e: { rowKey: string; salt: string }) => {
      if (rows.has(e.rowKey)) return Promise.reject(fail(409));
      rows.set(e.rowKey, e.salt);
      return Promise.resolve();
    }),
    deleteEntity: vi.fn((_pk: string, rk: string) => Promise.resolve(void rows.delete(rk))),
    async *listEntities() {
      await Promise.resolve();
      for (const rowKey of [...rows.keys()]) yield { rowKey };
    },
  } satisfies SaltTableLike;
  return { rows, table };
}

const NOW = Date.parse('2026-12-10T12:00:00Z');

describe('createSaltProvider', () => {
  it('creates a day salt once and serves it from memory', async () => {
    const { table } = fakeTable();
    const salt = createSaltProvider(
      table,
      () => NOW,
      () => 'abc',
    );
    expect(await Promise.all([salt('20261210'), salt('20261210')])).toEqual(['abc', 'abc']);
    expect(await salt('20261210')).toBe('abc');
    expect(table.getEntity).toHaveBeenCalledTimes(1);
    expect(table.createEntity).toHaveBeenCalledTimes(1);
  });

  it('re-reads the stored value on a create conflict', async () => {
    const { table, rows } = fakeTable();
    table.createEntity.mockImplementationOnce((e) => {
      rows.set(e.rowKey, 'winner');
      return Promise.reject(fail(409));
    });
    expect(
      await createSaltProvider(
        table,
        () => NOW,
        () => 'loser',
      )('20261210'),
    ).toBe('winner');
  });

  it('deletes salts older than yesterday on the first use of each day', async () => {
    const { table, rows } = fakeTable({ '20261208': 'old', '20261209': 'yesterday' });
    let time = NOW;
    const salt = createSaltProvider(
      table,
      () => time,
      () => 'new',
    );
    await salt('20261210');
    expect([...rows.keys()]).toEqual(['20261209', '20261210']);
    time += 86_400_000;
    await salt('20261211');
    expect([...rows.keys()]).toEqual(['20261210', '20261211']);
  });

  it('logs a failed cleanup and still answers', async () => {
    const { table } = fakeTable({ '20261201': 'old' });
    table.deleteEntity.mockRejectedValueOnce(fail(500));
    const log = vi.fn();
    expect(
      await createSaltProvider(
        table,
        () => NOW,
        () => 'new',
        log,
      )('20261210'),
    ).toBe('new');
    expect(log).toHaveBeenCalledWith('salt cleanup failed', 500);
  });

  it('forgets a failed load so the next call retries', async () => {
    const { table } = fakeTable();
    table.getEntity.mockRejectedValueOnce(fail(503));
    const salt = createSaltProvider(
      table,
      () => NOW,
      () => 'abc',
    );
    await expect(salt('20261210')).rejects.toMatchObject({ statusCode: 503 });
    expect(await salt('20261210')).toBe('abc');
    table.createEntity.mockRejectedValueOnce(fail(500));
    await expect(salt('20261211')).rejects.toMatchObject({ statusCode: 500 });
  });
});
