// @vitest-environment node
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pageTitle } from './head';
import { TITLE_BRAND, siteRoutes } from './routes';

// Pins SEO values that the other suites do not guard.

const appDir = resolve(import.meta.dirname, '../..');
const read = (file: string) => readFileSync(join(appDir, file));

/** RIFF chunks of a WebP file, as [fourCC, payload] pairs. */
const webpChunks = (bytes: Buffer): [string, Buffer][] => {
  const chunks: [string, Buffer][] = [];
  for (let offset = 12; offset + 8 <= bytes.length;) {
    const size = bytes.readUInt32LE(offset + 4);
    chunks.push([bytes.toString('latin1', offset, offset + 4), bytes.subarray(offset + 8, offset + 8 + size)]);
    offset += 8 + size + (size % 2); // chunks are padded to an even length
  }
  return chunks;
};

describe.each(siteRoutes.map((r) => [r.path, r] as const))('title and description of %s', (_path, route) => {
  it('keeps the full title within 60 characters, ending in the title brand', () => {
    expect(pageTitle(route).length).toBeLessThanOrEqual(60);
    expect(pageTitle(route).endsWith(` | ${TITLE_BRAND}`)).toBe(true);
  });

  it('has a 50-160 character description', () => {
    expect(route.description.length).toBeGreaterThanOrEqual(50);
    expect(route.description.length).toBeLessThanOrEqual(160);
  });
});

describe('hero WebP file', () => {
  const chunks = webpChunks(read('public/images/jerusalem-bg.webp'));

  it('is 1024x768', () => {
    const [type, data] = chunks[0]!;
    // The shipped file is simple lossy WebP: a lone VP8 key frame.
    expect(type).toBe('VP8 ');
    expect(data.subarray(3, 6)).toEqual(Buffer.from([0x9d, 0x01, 0x2a]));
    expect([data.readUInt16LE(6) & 0x3fff, data.readUInt16LE(8) & 0x3fff]).toEqual([1024, 768]);
  });

  it('carries no EXIF metadata', () => {
    expect(chunks.map(([type]) => type)).not.toContain('EXIF');
    const extended = chunks.find(([type]) => type === 'VP8X');
    expect((extended?.[1].readUInt8(0) ?? 0) & 0x08).toBe(0);
  });
});

describe('.hero background', () => {
  const css = read('src/App.css').toString('utf8');
  const rule = /^\.hero \{([^}]*)\}/m.exec(css)?.[1] ?? '';
  const background = (/background:([^;]*);/.exec(rule)?.[1] ?? '').replace(/\s+/g, ' ').trim();

  it('layers the dark gradient over the image', () => {
    expect(background).toMatch(
      /^linear-gradient\(135deg, rgba\(60, 47, 42, 0\.9\) 0%, rgba\(110, 91, 81, 0\.82\) 60%, rgba\(60, 47, 42, 0\.92\) 100%\), url\(/,
    );
  });

  it('centers, covers and does not repeat the image', () => {
    expect(background).toMatch(/url\('\/images\/jerusalem-bg\.webp'\) center\/cover no-repeat$/);
  });
});

describe('robots.txt section comments', () => {
  const lines = read('public/robots.txt').toString('utf8').split(/\r?\n/);

  it.each([
    ['# Search and answer agents', 'User-agent: OAI-SearchBot'],
    ['# Training crawlers', 'User-agent: GPTBot'],
  ])('keeps "%s" above its first agent', (comment, firstAgent) => {
    expect(lines).toContain(comment);
    expect(lines[lines.indexOf(comment) + 1]).toBe(firstAgent);
  });
});

describe('IndexNow sitemap poll and key check', () => {
  const KEY = 'b'.repeat(32);
  const SITEMAP = '<urlset><url><loc>https://kingdavidconsulting.com/</loc></url></urlset>';
  let tmp: string;

  beforeAll(() => {
    tmp = mkdtempSync(join(tmpdir(), 'seo-sweep-'));
    writeFileSync(join(tmp, 'sitemap.xml'), SITEMAP);
    writeFileSync(join(tmp, 'indexnow-key.txt'), `${KEY}\n`);
    // Replaces fetch in the child process so the script cannot reach the network,
    // and resolves timers at once so a failing poll does not wait.
    writeFileSync(
      join(tmp, 'fake-network.mjs'),
      `import timers from 'node:timers/promises';
import { syncBuiltinESMExports } from 'node:module';
timers.setTimeout = async () => {};
syncBuiltinESMExports();
globalThis.fetch = async (url, init = {}) => {
  if (init.method === 'POST') return new Response(null, { status: 200 });
  return new Response(url.endsWith('/sitemap.xml') ? ${JSON.stringify(`${SITEMAP}\n`)} : ${JSON.stringify(`${KEY}\n`)});
};
`,
    );
  });

  afterAll(() => rmSync(tmp, { recursive: true, force: true }));

  it('accepts a live sitemap and a live key file that each end with a newline', () => {
    const { status, stdout } = spawnSync(
      process.execPath,
      ['--import', pathToFileURL(join(tmp, 'fake-network.mjs')).href, join(appDir, 'scripts/indexnow.mjs'), '--dist', tmp],
      { encoding: 'utf8' },
    );
    expect(status).toBe(0);
    expect(stdout).toContain('IndexNow accepted 1 URLs');
    expect(stdout).not.toContain('::warning::');
  });
});
