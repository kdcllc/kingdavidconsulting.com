import { describe, expect, it, vi } from 'vitest';
import type { HitEntity } from '../../shared/analytics.js';
import { createAnalyticsStore, type Rollup, type TableLike } from './store.js';

type Row = Record<string, unknown> & { partitionKey: string; rowKey: string };

function fakeTable() {
  const rows = new Map<string, Row>();
  const key = (pk: unknown, rk: unknown) => `${String(pk)}|${String(rk)}`;
  const table = {
    createEntity: vi.fn((e: object) => Promise.resolve(void rows.set(key((e as Row).partitionKey, (e as Row).rowKey), e as Row))),
    getEntity: vi.fn((pk: string, rk: string) => {
      const row = rows.get(key(pk, rk));
      return row ? Promise.resolve(row) : Promise.reject(Object.assign(new Error('nf'), { statusCode: 404 }));
    }),
    upsertEntity: vi.fn((e: object) => Promise.resolve(void rows.set(key((e as Row).partitionKey, (e as Row).rowKey), e as Row))),
    // Understands the `PartitionKey eq|gt|lt 'x'` filters and returns rows in key order, as Table storage does.
    async *listEntities({ queryOptions: { filter } }: { queryOptions: { filter: string } }) {
      await Promise.resolve();
      const terms = [...filter.matchAll(/PartitionKey (eq|gt|lt) '([^']*)'/g)];
      for (const [, row] of [...rows].sort(([a], [b]) => (a < b ? -1 : 1))) {
        const pk = row.partitionKey;
        if (terms.every(([, op, v]) => (op === 'eq' ? pk === v : op === 'gt' ? pk > v! : pk < v!))) yield row;
      }
    },
    submitTransaction: vi.fn((actions: unknown[]) => {
      for (const [, e] of actions as [string, Row][]) rows.delete(key(e.partitionKey, e.rowKey));
      return Promise.resolve();
    }),
  } satisfies TableLike;
  return { rows, table };
}

const hit = (partitionKey: string, rowKey: string) => ({ partitionKey, rowKey }) as HitEntity;
const EMPTY: Rollup = {
  views: 0,
  uniques: 0,
  paths: [],
  referrers: [],
  countries: [],
  devices: [],
  browsers: [],
  os: [],
  utmSources: [],
  cities: [],
  aiReferrers: [],
};

function setup() {
  const hits = fakeTable();
  const daily = fakeTable();
  return { hits, daily, store: createAnalyticsStore({ hits: hits.table, daily: daily.table }) };
}

describe('createAnalyticsStore', () => {
  it('lists one partition only', async () => {
    const { store } = setup();
    await store.addHit(hit('main-20261201', 'a'));
    await store.addHit(hit('main-20261202', 'b'));
    expect(await store.listHits('main', '20261201')).toEqual([hit('main-20261201', 'a')]);
  });

  it('round-trips a rollup, answers null when missing and rethrows other errors', async () => {
    const { store, daily } = setup();
    expect(await store.getDaily('blog', '20261201')).toBeNull();
    const rollup: Rollup = { ...EMPTY, views: 3, uniques: 2, paths: [{ key: '/a', views: 3 }] };
    await store.putDaily('blog', '20261201', rollup);
    expect(daily.rows.get('blog|20261201')).toMatchObject({ views: 3, uniques: 2, paths: '[{"key":"/a","views":3}]' });
    expect(await store.getDaily('blog', '20261201')).toEqual(rollup);
    daily.table.getEntity.mockRejectedValueOnce(Object.assign(new Error('x'), { statusCode: 500 }));
    await expect(store.getDaily('blog', '20261201')).rejects.toMatchObject({ statusCode: 500 });
  });

  it('reads a row stored before cities and AI referrers with both empty', async () => {
    const { store, daily } = setup();
    daily.rows.set('blog|20261101', {
      partitionKey: 'blog',
      rowKey: '20261101',
      views: 1,
      uniques: 1,
      countries: '[{"key":"US","views":1}]',
    });
    const old = { ...EMPTY, views: 1, uniques: 1, countries: [{ key: 'US', views: 1 }] };
    expect(await store.getDaily('blog', '20261101')).toEqual(old);
    expect(await store.listDaily('blog')).toEqual([{ day: '20261101', rollup: old }]);
  });

  it('lists every rollup of one site with one query', async () => {
    const { store, daily } = setup();
    await store.putDaily('blog', '20261201', { ...EMPTY, views: 1, cities: [{ key: 'k', views: 1 }] });
    await store.putDaily('blog', '20261202', { ...EMPTY, views: 2, aiReferrers: [{ key: 'Claude', views: 2 }] });
    await store.putDaily('main', '20261201', EMPTY);
    const list = vi.spyOn(daily.table, 'listEntities');
    expect(
      (await store.listDaily('blog')).map((d) => [d.day, d.rollup.views, d.rollup.cities.length, d.rollup.aiReferrers.length]),
    ).toEqual([
      ['20261201', 1, 1, 0],
      ['20261202', 2, 0, 1],
    ]);
    expect(list.mock.calls).toEqual([[{ queryOptions: { filter: "PartitionKey eq 'blog'" } }]]);
  });

  it('keeps the top 200 rows and truncates further to fit a 64 KiB property', async () => {
    const { store } = setup();
    const rows = (n: number, pad: number) => Array.from({ length: n }, (_, i) => ({ key: `${i}`.padEnd(pad, 'x'), views: 1 }));
    await store.putDaily('main', '20261201', { ...EMPTY, countries: rows(201, 2), paths: rows(200, 200) });
    const stored = (await store.getDaily('main', '20261201'))!;
    expect(stored.countries).toHaveLength(200);
    const size = JSON.stringify(stored.paths).length;
    expect(size).toBeLessThanOrEqual(32 * 1024);
    expect(size).toBeGreaterThan(32 * 1024 - 300);
  });

  it('lists old partitions of both sites oldest first, excluding the cutoff day', async () => {
    const { store } = setup();
    for (const pk of ['main-20260103', 'main-20260101', 'blog-20260102', 'blog-20260105']) {
      await store.addHit(hit(pk, 'a'));
      await store.addHit(hit(pk, 'b'));
    }
    expect(await store.listOldPartitions('20260105', 7)).toEqual([
      { site: 'main', day: '20260101' },
      { site: 'blog', day: '20260102' },
      { site: 'main', day: '20260103' },
    ]);
    expect(await store.listOldPartitions('20260105', 1)).toEqual([{ site: 'main', day: '20260101' }]);
  });

  it('deletes a partition in batches of 100', async () => {
    const { store, hits } = setup();
    for (let i = 0; i < 101; i++) await store.addHit(hit('main-20260101', `${i}`));
    await store.deleteHits('main', '20260101');
    expect(hits.table.submitTransaction.mock.calls.map((c) => c[0].length)).toEqual([100, 1]);
    expect(hits.rows.size).toBe(0);
  });
});
