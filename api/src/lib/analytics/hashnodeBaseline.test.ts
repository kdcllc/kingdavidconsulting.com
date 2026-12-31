import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { HASHNODE_BASELINE, baselineViewsBetween, baselineViewsOn } from './hashnodeBaseline.js';

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
const postsDir = new URL('../../../../blog/content/posts/', import.meta.url);

describe('HASHNODE_BASELINE', () => {
  it('matches the dashboard totals', () => {
    expect(HASHNODE_BASELINE).toMatchObject({ source: 'hashnode', through: '2026-12-31', allTime: 1883 });
    expect(Object.keys(HASHNODE_BASELINE.posts)).toHaveLength(16);
    expect(sum(Object.values(HASHNODE_BASELINE.posts))).toBe(925);
    expect(sum(Object.values(HASHNODE_BASELINE.days))).toBe(186);
  });

  it('has one key for every date from 2026-12-02 to 2026-12-31', () => {
    const expected = Array.from({ length: 30 }, (_, i) => `2026-12-${String(i + 2).padStart(2, '0')}`);
    expect(Object.keys(HASHNODE_BASELINE.days).sort()).toEqual(expected);
  });

  it('only names posts that exist', () => {
    const slugs = Object.keys(HASHNODE_BASELINE.posts);
    expect(slugs.filter((slug) => !existsSync(new URL(`${slug}.md`, postsDir)))).toEqual([]);
  });
});

describe('baselineViewsOn', () => {
  it('returns the views of a day in the series and 0 outside it', () => {
    expect(baselineViewsOn('2026-12-02')).toBe(5);
    expect(baselineViewsOn('2026-12-31')).toBe(7);
    expect(baselineViewsOn('2026-12-01')).toBe(0);
    expect(baselineViewsOn('2027-01-01')).toBe(0);
  });
});

describe('baselineViewsBetween', () => {
  it('sums both ends inclusively', () => {
    expect(baselineViewsBetween('2026-12-25', '2026-12-31')).toBe(56);
    expect(baselineViewsBetween('2026-12-29', '2026-12-29')).toBe(30);
    expect(baselineViewsBetween('2026-01-01', '2027-12-31')).toBe(186);
  });

  it('returns 0 when the range does not overlap the series', () => {
    expect(baselineViewsBetween('2026-11-01', '2026-12-01')).toBe(0);
    expect(baselineViewsBetween('2027-01-01', '2027-01-31')).toBe(0);
  });
});
