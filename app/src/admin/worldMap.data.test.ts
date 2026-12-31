import { describe, expect, it } from 'vitest';
import { COUNTRIES, MAP_HEIGHT, MAP_WIDTH, project } from './worldMap.data';

describe('world map data', () => {
  it('has at least 170 countries with unique ids, including the required codes', () => {
    const ids = COUNTRIES.map((c) => c.id);
    expect(ids.length).toBeGreaterThanOrEqual(170);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual(expect.arrayContaining(['US', 'DE', 'IN', 'BR', 'IL', 'GB', 'XK', 'X-N-Cyprus', 'X-Somaliland']));
  });

  it('gives every country a name and a path starting with M', () => {
    expect(COUNTRIES.filter((c) => !c.name || !c.d.startsWith('M'))).toEqual([]);
  });

  it('projects the corners and the origin onto the viewBox', () => {
    expect([MAP_WIDTH, MAP_HEIGHT]).toEqual([1000, 500]);
    expect(project(90, -180)).toEqual([0, 0]);
    expect(project(90, 180)).toEqual([1000, 0]);
    expect(project(-90, -180)).toEqual([0, 500]);
    expect(project(-90, 180)).toEqual([1000, 500]);
    expect(project(0, 0)).toEqual([500, 250]);
  });
});
