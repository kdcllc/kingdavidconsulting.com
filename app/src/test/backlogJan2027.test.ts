// @vitest-environment node
// Gap guards for goal backlog-jan-2027: tasks 06/06a (map colors), 08 (deploy independence), 09 (glob override).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (rel: string) => readFileSync(resolve(import.meta.dirname, rel), 'utf8');

describe('admin map shades', () => {
  const css = read('../admin/admin.css');
  const color = (n: number) => {
    const block = new RegExp(`\\.admin-map__shade-${n}\\s*\\{([^}]*)\\}`).exec(css)?.[1] ?? '';
    return /background:\s*(#[0-9a-f]{6})/i.exec(block)![1]!;
  };
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a: string, b: string) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
    return (hi + 0.05) / (lo + 0.05);
  };
  const card = '#fffaf0';
  const ramp = [1, 2, 3, 4, 5];

  it.each(ramp)('shade %i is at least 3:1 against the card', (n) => {
    expect(ratio(color(n), card)).toBeGreaterThanOrEqual(3);
  });
  it('gets darker at every step', () => {
    const levels = ramp.map((n) => luminance(color(n)));
    expect(levels).toEqual([...new Set(levels)].sort((a, b) => b - a));
  });
  it('keeps the no-visits fill lighter than shade 1 and visible on the card', () => {
    expect(luminance(color(0))).toBeGreaterThan(luminance(color(1)));
    expect(ratio(color(0), color(1))).toBeGreaterThanOrEqual(1.5);
    expect(ratio(color(0), card)).toBeGreaterThanOrEqual(1.2);
  });
});

describe('deploy workflow: blog and connector are independent', () => {
  const workflow = read('../../../.github/workflows/deploy.yml');
  const step = (name: string) => workflow.split(/\n {6}- name: /).find((s) => s.startsWith(`${name}\n`)) ?? '';

  it('gets the blog token whatever happened to the connector infrastructure', () => {
    const token = step('Get the blog deployment token');
    expect(token).toContain("if: steps.azure_login.outcome == 'success' && steps.blog_config.outcome == 'success'");
    expect(token).not.toContain('steps.connector_infra');
  });
  it('lets a failed blog config check continue to the connector steps and still reports it', () => {
    expect(step('Check the blog config is in dist')).toContain('continue-on-error: true');
    expect(step('Report a blog deploy failure')).toContain("steps.blog_config.outcome == 'failure'");
  });
});

describe('patched glob', () => {
  it('overrides glob at 15.0.14 or later and locks every copy to that version', () => {
    const pkg = JSON.parse(read('../../package.json')) as { overrides: { glob: string } };
    const lock = JSON.parse(read('../../package-lock.json')) as { packages: Record<string, { version: string }> };
    const version = pkg.overrides.glob;
    expect(version.localeCompare('15.0.14', undefined, { numeric: true })).toBeGreaterThanOrEqual(0);
    const locked = Object.entries(lock.packages).filter(([path]) => path.endsWith('node_modules/glob'));
    expect(locked.length).toBeGreaterThan(0);
    expect(locked.filter(([, entry]) => entry.version !== version)).toEqual([]);
  });
});
