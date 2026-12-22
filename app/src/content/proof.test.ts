import { describe, expect, it } from 'vitest';
import { ossProjects, outcomes } from './proof';
import { defined } from '../test/defined';

describe('proof', () => {
  it('lists exactly one open-source project, kdcllc/skills', () => {
    expect(ossProjects).toHaveLength(1);
    expect(defined(ossProjects[0]).name).toBe('kdcllc/skills');
    expect(defined(ossProjects[0]).url).toBe('https://github.com/kdcllc/skills');
    expect(defined(ossProjects[0]).license).toBe('MIT');
    expect(defined(ossProjects[0]).highlights.length).toBeGreaterThan(0);
  });

  it('ships with no client outcomes', () => {
    expect(outcomes).toEqual([]);
  });

  it('carries no star or download numbers', () => {
    const serialized = JSON.stringify({ ossProjects, outcomes });
    expect(serialized).not.toMatch(/\d\s*(?:star|download)/i);
  });
});
