// @vitest-environment node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SITE_ORIGIN, absoluteUrl, siteRoutes } from './routes';

// Guards app/public/robots.txt and the crawl headers in staticwebapp.config.json.

const read = (file: string) => readFileSync(resolve(import.meta.dirname, '../../..', file), 'utf8');

const robots = read('app/public/robots.txt');
// Same grouping as app/scripts/verify-dist.mjs: blank lines separate groups, comments are ignored.
const groups = robots
  .split(/\r?\n\s*\r?\n/)
  .map((g) =>
    g
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#')),
  )
  .filter((g) => g.some((l) => /^user-agent:/i.test(l)));

// Read as text: importing verify-dist.mjs would run a vite build.
const literal = /const REQUIRED_BOTS = \[([\s\S]*?)\];/.exec(read('app/scripts/verify-dist.mjs'))?.[1] ?? '';
const requiredBots = [...literal.matchAll(/'([^']+)'/g)].map((m) => m[1]);

const RULES = ['Allow: /', 'Disallow: /admin', 'Disallow: /api/', 'Content-Signal: search=yes, ai-input=yes, ai-train=yes'];

describe('robots.txt', () => {
  it('gives every group the same allow, disallow and content-signal rules', () => {
    expect(groups.length).toBeGreaterThan(0);
    for (const group of groups) {
      const rules = group.filter((l) => !/^(user-agent|sitemap):/i.test(l));
      expect(rules.sort()).toEqual([...RULES].sort());
    }
  });

  it('names every required bot and the wildcard', () => {
    expect(requiredBots.length).toBeGreaterThan(0);
    const lines = groups.flat();
    for (const bot of ['*', ...requiredBots]) {
      expect(lines).toContain(`User-agent: ${bot}`);
    }
  });

  it('keeps the sitemap line and the llms.txt comment', () => {
    const lines = robots.split(/\r?\n/);
    expect(lines).toContain(`Sitemap: ${SITE_ORIGIN}/sitemap.xml`);
    expect(lines.some((l) => l.startsWith('#') && l.includes(`${SITE_ORIGIN}/llms.txt`))).toBe(true);
  });
});

interface SwaRoute {
  route: string;
  rewrite?: string;
  redirect?: string;
  statusCode?: number;
  headers?: Record<string, string>;
}

const rawConfig = read('staticwebapp.config.json');
const config = JSON.parse(rawConfig) as { routes: SwaRoute[]; mimeTypes: Record<string, string> };
const entries = (route: string) => config.routes.filter((r) => r.route === route);

const NOINDEX = ['/llms-full.txt', '/info.md', '/info.txt', '/info.json', '/site.json', '/sitemap.json'];

describe('staticwebapp.config.json crawl headers', () => {
  it.each(siteRoutes.map((r) => [r.markdownPath, r.path]))('%s has one canonical Link to its HTML page', (markdownPath, path) => {
    expect(entries(markdownPath)).toEqual([{ route: markdownPath, headers: { Link: `<${absoluteUrl(path)}>; rel="canonical"` } }]);
  });

  it('maps /index.md to the site root', () => {
    expect(entries('/index.md')[0]?.headers?.Link).toBe('<https://kingdavidconsulting.com/>; rel="canonical"');
  });

  it('redirects /index to the site root with 301, leaving /index.html to the platform', () => {
    expect(entries('/index')).toEqual([{ route: '/index', redirect: '/', statusCode: 301 }]);
    expect(entries('/index.html')).toEqual([]);
  });

  it('sets no canonical Link outside the markdown mirrors', () => {
    const linked = config.routes.filter((r) => Object.keys(r.headers ?? {}).some((h) => h.toLowerCase() === 'link'));
    expect(linked.map((r) => r.route).sort()).toEqual(siteRoutes.map((r) => r.markdownPath).sort());
  });

  it('has no earlier wildcard route that could match a markdown mirror', () => {
    for (const { markdownPath } of siteRoutes) {
      const first = config.routes.find((r) =>
        new RegExp(`^${r.route.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`).test(markdownPath),
      );
      expect(first?.route).toBe(markdownPath);
    }
  });

  it.each(NOINDEX)('%s is noindex', (route) => {
    expect(entries(route)).toEqual([{ route, headers: { 'X-Robots-Tag': 'noindex' } }]);
  });

  it('marks every rewrite alias of a noindex path as noindex', () => {
    const aliases = config.routes.filter((r) => r.rewrite !== undefined && NOINDEX.includes(r.rewrite));
    expect(aliases.length).toBeGreaterThanOrEqual(2);
    for (const alias of aliases) {
      expect(alias.headers?.['X-Robots-Tag'], alias.route).toBe('noindex');
    }
  });

  it.each(['/llms.txt', '/robots.txt', '/sitemap.xml'])('%s gets no noindex header', (route) => {
    expect(entries(route).filter((r) => r.headers?.['X-Robots-Tag'])).toEqual([]);
  });

  it('serves .md as markdown and stays under the 20,480 byte limit', () => {
    expect(config.mimeTypes['.md']).toBe('text/markdown; charset=utf-8');
    expect(Buffer.byteLength(rawConfig)).toBeLessThan(20480);
  });
});
