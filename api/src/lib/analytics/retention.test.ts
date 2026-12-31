import { describe, expect, it, vi } from 'vitest';
import type { HitEntity } from '../../shared/analytics.js';
import { rollupDay, runRetention, summarize } from './retention.js';
import type { AnalyticsStore } from './store.js';

const hit = (visitor: string, path: string) =>
  ({ path, visitor, refHost: '', country: 'US', device: 'desktop', browser: 'Chrome', os: 'Linux', utmSource: '' }) as HitEntity;

function fakeStore() {
  const order: string[] = [];
  const store = {
    addHit: vi.fn(() => Promise.resolve()),
    listHits: vi.fn(() => Promise.resolve([hit('a', '/x')])),
    getDaily: vi.fn<AnalyticsStore['getDaily']>(() => Promise.resolve(null)),
    putDaily: vi.fn<AnalyticsStore['putDaily']>((site, day) => Promise.resolve(void order.push(`put ${site} ${day}`))),
    listOldPartitions: vi.fn<AnalyticsStore['listOldPartitions']>(() =>
      Promise.resolve([
        { site: 'main', day: '20260101' },
        { site: 'blog', day: '20260102' },
      ]),
    ),
    deleteHits: vi.fn<AnalyticsStore['deleteHits']>((site, day) => Promise.resolve(void order.push(`delete ${site} ${day}`))),
  } satisfies AnalyticsStore;
  return { store, order };
}

describe('rollups', () => {
  it('counts views, distinct visitors and sorted dimension rows', () => {
    const rollup = summarize([hit('a', '/b'), hit('a', '/a'), hit('b', '/c'), hit('b', '/c')]);
    expect(rollup).toMatchObject({ views: 4, uniques: 2, referrers: [{ key: '', views: 4 }] });
    expect(rollup.paths).toEqual([
      { key: '/c', views: 2 },
      { key: '/a', views: 1 },
      { key: '/b', views: 1 },
    ]);
  });

  it('saves what it computes', async () => {
    const { store } = fakeStore();
    const rollup = await rollupDay(store, 'main', '20260101');
    expect(store.putDaily).toHaveBeenCalledWith('main', '20260101', rollup);
  });
});

describe('runRetention', () => {
  it('asks for partitions older than 90 days and rolls each up before deleting it', async () => {
    const { store, order } = fakeStore();
    expect(await runRetention(store, '20261230')).toBe(2);
    expect(store.listOldPartitions).toHaveBeenCalledWith('20261001', 7);
    expect(order).toEqual(['put main 20260101', 'delete main 20260101', 'put blog 20260102', 'delete blog 20260102']);
  });

  it('keeps an existing rollup', async () => {
    const { store } = fakeStore();
    store.getDaily.mockResolvedValue(summarize([]));
    await runRetention(store, '20261230', 2);
    expect(store.putDaily).not.toHaveBeenCalled();
    expect(store.deleteHits).toHaveBeenCalledTimes(2);
  });

  it('does not delete a partition whose rollup failed, and never throws', async () => {
    const { store } = fakeStore();
    const log = vi.fn();
    store.putDaily.mockRejectedValueOnce(Object.assign(new Error('x'), { statusCode: 500 }));
    expect(await runRetention(store, '20261230', 7, log)).toBe(1);
    expect(store.deleteHits.mock.calls).toEqual([['blog', '20260102']]);
    store.listOldPartitions.mockRejectedValueOnce(new Error('down'));
    expect(await runRetention(store, '20261230', 7, log)).toBe(0);
    expect(log.mock.calls).toEqual([
      ['retention partition failed', 500],
      ['retention listing failed', 'Error'],
    ]);
  });
});
