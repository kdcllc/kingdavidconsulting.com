import { describe, expect, it } from 'vitest';
import { ogSvg } from '../../scripts/og-images.mjs';

// The footer is the only <text> that is not a title line.
const titleLines = (title: string): string[] =>
  [...ogSvg({ title }).matchAll(/<text[^>]*font-weight="bold"[^>]*>([^<]*)<\/text>/g)].map((m) => m[1] ?? '');

describe('ogSvg', () => {
  it('escapes markup characters in the title', () => {
    const svg = ogSvg({ title: 'R&D <AI>' });
    expect(svg).toContain('R&amp;D &lt;AI&gt;');
    expect(svg).not.toContain('<AI>');
  });

  it('has the share image size and footer', () => {
    const svg = ogSvg({ title: 'Pricing' });
    expect(svg).toContain('width="1200" height="630"');
    expect(svg).toContain('>kingdavidconsulting.com</text>');
  });

  it('keeps a line of exactly 28 characters and wraps the 29th', () => {
    expect(titleLines(`${'a'.repeat(20)} ${'b'.repeat(7)}`)).toHaveLength(1);
    expect(titleLines(`${'a'.repeat(20)} ${'b'.repeat(8)}`)).toEqual(['a'.repeat(20), 'b'.repeat(8)]);
  });

  it('cuts at three lines with an ellipsis', () => {
    const lines = titleLines(Array(20).fill('modernization').join(' '));
    expect(lines).toHaveLength(3);
    expect(lines[2]?.endsWith('…')).toBe(true);
    expect(lines.every((line) => line.length <= 28)).toBe(true);
  });

  it('splits a word longer than a line', () => {
    expect(titleLines('x'.repeat(40))).toEqual(['x'.repeat(28), 'x'.repeat(12)]);
  });
});
