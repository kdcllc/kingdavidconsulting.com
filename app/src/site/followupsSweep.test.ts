// @vitest-environment jsdom
// Guards for gaps the seo-followups evaluators found unguarded (follow-ups.md, "candidate for T10").
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { composePage } from '../../scripts/prerender-lib.mjs';
import { render, renderHeadTags, siteRoutes } from '../entry-server';
import { jsonLdForRoute } from './jsonLd';

const appDir = resolve(import.meta.dirname, '../..');
const read = (file: string) => readFileSync(join(appDir, file), 'utf8');
const parse = (html: string) => new DOMParser().parseFromString(html, 'text/html');

let tmp: string;
beforeAll(() => {
  tmp = mkdtempSync(join(tmpdir(), 'followups-'));
});
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

describe('SWA noindex aliases', () => {
  interface SwaRoute {
    route: string;
    rewrite?: string;
    headers?: Record<string, string>;
  }
  const { routes } = JSON.parse(read('../staticwebapp.config.json')) as { routes: SwaRoute[] };
  const isNoindex = (r: SwaRoute) => /\bnoindex\b/.test(r.headers?.['X-Robots-Tag'] ?? '');
  const noindexTargets = new Set(routes.filter(isNoindex).map((r) => r.route));
  const aliases = routes.filter((r) => r.rewrite !== undefined && noindexTargets.has(r.rewrite));
  const matches = (pattern: string, path: string) =>
    new RegExp(`^${pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`).test(path);

  it('sends noindex on every rewrite to a noindex target', () => {
    expect(aliases.map((r) => r.route)).toEqual(expect.arrayContaining(['/sitemap', '/info']));
    expect(aliases.filter((r) => !isNoindex(r)).map((r) => r.route)).toEqual([]);
  });

  it.each(['/sitemap', '/info'])('%s is matched by its own route before any wildcard', (path) => {
    expect(routes.find((r) => matches(r.route, path))?.route).toBe(path);
  });
});

describe('business markup', () => {
  const forbiddenType = ['Professional', 'Service'].join('');
  const forbiddenKeys = ['address', 'telephone', 'email'];

  const violations = (node: unknown): string[] => {
    if (typeof node === 'string') return node === forbiddenType ? [node] : [];
    if (node === null || typeof node !== 'object') return [];
    return Object.entries(node).flatMap(([key, value]) => [...(forbiddenKeys.includes(key) ? [key] : []), ...violations(value)]);
  };

  it('has no street address, phone, email or local-business type on any route', () => {
    const nodes = siteRoutes.flatMap((route) => jsonLdForRoute(route));
    expect(nodes).toContainEqual(expect.objectContaining({ '@type': 'Organization' }));
    expect(violations(nodes)).toEqual([]);
  });

  it('has none of them in the index.html fallback head either', () => {
    const nodes = [...parse(read('index.html')).querySelectorAll('script[type="application/ld+json"]')].map(
      (script) => JSON.parse(script.textContent ?? '') as unknown,
    );
    expect(nodes).toContainEqual(expect.objectContaining({ '@type': 'Organization' }));
    expect(violations(nodes)).toEqual([]);
  });
});

describe('page images', () => {
  it('serves the home hero logo from the large logo file', () => {
    const logos = parse(render('/')).querySelectorAll('img.hero-logo');
    expect([...logos].map((img) => img.getAttribute('src'))).toEqual(['/images/logos/site-logo-large.png']);
  });

  const home = siteRoutes.find((r) => r.path === '/')!;
  const fallbackPage = () => {
    const doc = parse(read('index.html'));
    doc.querySelector('#root')!.innerHTML = render('/');
    return doc;
  };
  const prerenderedPage = () => parse(composePage(read('index.html'), renderHeadTags(home), render('/')));

  it.each([
    ['index.html head with the rendered body', fallbackPage],
    ['prerendered home page', prerenderedPage],
  ])('gives only the hero WebP preload high fetch priority: %s', (_, page) => {
    const doc = page();
    expect(doc.querySelector('#root img.hero-logo')).not.toBeNull();
    const high = [...doc.querySelectorAll('[fetchpriority="high"]')];
    expect(high.map((el) => [el.tagName, el.getAttribute('href')])).toEqual([['LINK', '/images/jerusalem-bg.webp']]);
  });

  it('decodes the contact accent asynchronously and loads it eagerly', () => {
    const accent = parse(render('/contact')).querySelector('img.contact-accent');
    expect(accent).not.toBeNull();
    expect(accent!.getAttribute('decoding')).toBe('async');
    expect(accent!.hasAttribute('loading')).toBe(false);
  });
});

describe('IndexNow failure handling', () => {
  const KEY = 'b'.repeat(32);
  const SITEMAP = '<urlset><url><loc>https://kingdavidconsulting.com/</loc></url></urlset>\n';
  const KEY_URL = 'https://kingdavidconsulting.com/indexnow-key.txt';

  // The child's fetch and sleep are both replaced, so nothing reaches the network or waits.
  const runScript = ({ sitemapBody = SITEMAP, keyStatus = 200, postError = '' } = {}) => {
    writeFileSync(join(tmp, 'sitemap.xml'), SITEMAP);
    writeFileSync(join(tmp, 'indexnow-key.txt'), `${KEY}\n`);
    const preload = join(tmp, 'fake-network.mjs');
    writeFileSync(
      preload,
      `import timers from 'node:timers/promises';
import { syncBuiltinESMExports } from 'node:module';
timers.setTimeout = async (ms) => console.log('SLEEP ' + ms);
syncBuiltinESMExports();
globalThis.fetch = async (url, init = {}) => {
  console.log('FETCH ' + (init.method ?? 'GET') + ' ' + url);
  if (init.method === 'POST') {
    if (${JSON.stringify(postError)}) throw new Error(${JSON.stringify(postError)});
    return new Response(null, { status: 200 });
  }
  if (url === ${JSON.stringify(KEY_URL)}) return new Response(${JSON.stringify(KEY)}, { status: ${keyStatus} });
  return new Response(${JSON.stringify(sitemapBody)});
};
`,
    );
    const args = ['--import', pathToFileURL(preload).href, join(appDir, 'scripts/indexnow.mjs'), '--dist', tmp];
    const { status, stdout } = spawnSync(process.execPath, args, { encoding: 'utf8', timeout: 30_000 });
    return { status, lines: stdout.trimEnd().split('\n') };
  };

  it('sleeps 10 s between each of the 12 sitemap polls', () => {
    const { lines } = runScript({ sitemapBody: '<urlset></urlset>' });
    const poll = 'FETCH GET https://kingdavidconsulting.com/sitemap.xml';
    expect(lines.slice(0, -1)).toEqual([...Array.from({ length: 11 }, () => [poll, 'SLEEP 10000']).flat(), poll]);
  });

  it('collapses newlines so the whole reason stays in one warning line', () => {
    const { status, lines } = runScript({ postError: 'first\r\nsecond\n::error::third' });
    expect(status).toBe(0);
    expect(lines.filter((line) => !line.startsWith('FETCH '))).toEqual([
      '::warning::IndexNow submission skipped: first second ::error::third',
    ]);
  });

  it('does not submit when the key URL answers 503, even with the right body', () => {
    const { status, lines } = runScript({ keyStatus: 503 });
    expect(status).toBe(0);
    expect(lines).toContain(`FETCH GET ${KEY_URL}`);
    expect(lines.filter((line) => line.startsWith('FETCH POST'))).toEqual([]);
    expect(lines).toContain(`::warning::IndexNow submission skipped: the key at ${KEY_URL} is not live`);
  });
});

describe('prerender.mjs library errors', () => {
  const TEMPLATE = '<head><!--head:start--><!--head:end--></head><body><div id="root"></div></body>';
  const STUB = `
export const siteRoutes = [{ path: '/', markdownPath: 'index.md', description: 'd' }];
export const CONTACT_STATUS_ROUTES: unknown[] = [];
export const render = () => '<p>x</p>';
export const renderHeadTags = () => '<meta charset="utf-8">';
export const htmlToMarkdown = () => '';
`;

  // Same temp-copy technique as src/test/prerender.test.ts.
  const runPrerender = (name: string, template: string) => {
    const root = join(tmp, name);
    for (const dir of ['scripts', 'src', 'dist']) mkdirSync(join(root, dir), { recursive: true });
    for (const file of ['scripts/prerender.mjs', 'scripts/prerender-lib.mjs']) copyFileSync(join(appDir, file), join(root, file));
    symlinkSync(join(appDir, 'node_modules'), join(root, 'node_modules'), 'junction');
    writeFileSync(join(root, 'package.json'), '{"type":"module"}');
    writeFileSync(join(root, 'src/entry-server.tsx'), STUB);
    writeFileSync(join(root, 'dist/index.html'), template);
    return spawnSync(process.execPath, [join(root, 'scripts/prerender.mjs')], { cwd: root, encoding: 'utf8', timeout: 60_000 });
  };

  it.each([
    ['no-markers', '<head></head><body></body>', 'dist/index.html is missing the head markers or the empty #root container'],
    ['no-title', TEMPLATE, 'rendered head has no <title>'],
  ])(
    'exits 1 with a prefixed message: %s',
    (name, template, message) => {
      const run = runPrerender(name, template);
      expect(run.stderr.split(/\r?\n/)).toContain(`prerender: ${message}`);
      expect(run.status).toBe(1);
    },
    90_000,
  );
});
