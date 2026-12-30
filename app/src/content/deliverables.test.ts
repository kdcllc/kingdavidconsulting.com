import { describe, expect, it } from 'vitest';
import * as deliverables from './deliverables';

const BANNED = [
  'digital transformation',
  'unlock value',
  'holistic',
  'end-to-end solutions',
  'readiness journey',
  'cutting-edge',
  'best-in-class',
  'partner on your journey',
  'proven track record',
  'heavy technical noise',
  'agentic ai consulting',
];

const strings = (value: unknown): string[] => {
  if (typeof value === 'string') return [value];
  if (value && typeof value === 'object') return Object.values(value).flatMap(strings);
  return [];
};

const text = strings(deliverables).join(' ');

describe('deliverables content', () => {
  it('has no banned phrases', () => {
    expect(BANNED.filter((phrase) => text.toLowerCase().includes(phrase))).toEqual([]);
  });

  it('meets the word floor', () => {
    expect(text.split(/\s+/).filter(Boolean).length).toBeGreaterThanOrEqual(600);
  });
});
