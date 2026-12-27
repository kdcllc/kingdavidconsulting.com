import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { render } from '../entry-server';

const root = resolve(__dirname, '../..');
const WEBP = resolve(root, 'public/images/jerusalem-bg.webp');
const MAX_BYTES = 119_298; // exclusive

describe('home hero background image', () => {
  it('is referenced as WebP by App.css', () => {
    const css = readFileSync(resolve(root, 'src/App.css'), 'utf8');
    expect(css).toContain("url('/images/jerusalem-bg.webp')");
    expect(css).not.toContain('jerusalem-bg.jpg');
  });

  it('is a valid WebP within the size budget', () => {
    expect(existsSync(WEBP)).toBe(true);
    const bytes = readFileSync(WEBP);
    expect(bytes.toString('latin1', 0, 4)).toBe('RIFF');
    expect(bytes.toString('latin1', 8, 12)).toBe('WEBP');
    expect(bytes.length).toBeLessThan(MAX_BYTES);
  });

  it('leaves the high fetch priority to the head preload alone', () => {
    const html = render('/');
    expect(html).toContain('class="hero-logo"');
    expect(html).not.toMatch(/fetchpriority="high"/i);
  });

  it('no longer ships the JPEG', () => {
    expect(existsSync(resolve(root, 'public/images/jerusalem-bg.jpg'))).toBe(false);
  });

  it('has no source file referencing the JPEG', () => {
    const src = resolve(root, 'src');
    const files = readdirSync(src, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile() && !entry.name.includes('.test.'))
      .map((entry) => resolve(entry.parentPath, entry.name));
    expect(files).toContain(resolve(src, 'App.css'));
    expect(files.filter((file) => readFileSync(file, 'utf8').includes('jerusalem-bg.jpg'))).toEqual([]);
  });
});
