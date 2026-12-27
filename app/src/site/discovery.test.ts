import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readinessStages } from '../content/roadmap';
import { pageTitle } from './head';
import { SITE_ORIGIN, siteRoutes } from './routes';

const root = resolve(__dirname, '../..');
const read = (rel: string): string => readFileSync(resolve(root, rel), 'utf8');

const llms = read('public/llms.txt');
const infoMd = read('public/info.md');
const infoTxt = read('public/info.txt');
const infoJson = JSON.parse(read('public/info.json')) as {
  pages: { title: string; url: string }[];
  readiness_stages: string[];
  services: { name: string; url: string; description: string }[];
};
const sitemapJson = JSON.parse(read('public/sitemap.json')) as {
  pages: { title: string; path: string; description: string }[];
};
const indexHtml = read('index.html');

const url = (path: string): string => (path === '/' ? `${SITE_ORIGIN}/` : `${SITE_ORIGIN}${path}`);
const serviceRoutes = siteRoutes.filter((r) => r.kind === 'service');

const section = (md: string, heading: string): string => {
  const start = md.indexOf(`## ${heading}`);
  expect(start, `${heading} section`).toBeGreaterThan(-1);
  const next = md.indexOf('\n## ', start + 3);
  return md.slice(start, next === -1 ? undefined : next);
};

describe('route metadata', () => {
  it('keeps full titles within 60 characters', () => {
    for (const r of siteRoutes) expect(pageTitle(r).length, r.path).toBeLessThanOrEqual(60);
  });

  it('has unique 50-160 character descriptions', () => {
    for (const r of siteRoutes) {
      expect(r.description.length, r.path).toBeGreaterThanOrEqual(50);
      expect(r.description.length, r.path).toBeLessThanOrEqual(160);
    }
    expect(new Set(siteRoutes.map((r) => r.description)).size).toBe(siteRoutes.length);
  });
});

describe('discovery files match routes.ts', () => {
  it('llms.txt lists each route title and description', () => {
    for (const r of siteRoutes) {
      expect(llms, r.path).toContain(`- [${r.title}](${SITE_ORIGIN}${r.markdownPath}): ${r.description}\n`);
    }
  });

  it('sitemap.json pages use the breadcrumb and description', () => {
    expect(sitemapJson.pages).toHaveLength(siteRoutes.length);
    for (const r of siteRoutes) {
      const page = sitemapJson.pages.find((p) => p.path === r.path);
      expect(page?.title, r.path).toBe(r.breadcrumb);
      expect(page?.description, r.path).toBe(r.description);
    }
  });

  it('info.json pages and services use the breadcrumb (and description for services)', () => {
    expect(infoJson.pages).toHaveLength(siteRoutes.length);
    for (const r of siteRoutes) {
      expect(infoJson.pages.find((p) => p.url === url(r.path))?.title, r.path).toBe(r.breadcrumb);
    }
    expect(infoJson.services).toHaveLength(serviceRoutes.length);
    for (const r of serviceRoutes) {
      const svc = infoJson.services.find((s) => s.url === url(r.path));
      expect(svc?.name, r.path).toBe(r.breadcrumb);
      expect(svc?.description, r.path).toBe(r.description);
    }
  });

  it('info.md Services and All Pages lists use the breadcrumb and description', () => {
    const services = section(infoMd, 'Services');
    for (const r of serviceRoutes) expect(services, r.path).toContain(`- [${r.breadcrumb}](${url(r.path)}): ${r.description}\n`);
    const pages = section(infoMd, 'All Pages');
    for (const r of siteRoutes) expect(pages, r.path).toContain(`- [${r.breadcrumb}](${url(r.path)}): ${r.description}\n`);
  });

  it('llms.txt, info.md and info.txt list exactly one line per route', () => {
    const txtStart = infoTxt.indexOf('ALL PAGES\n');
    expect(txtStart).toBeGreaterThan(-1);
    const txtPages = infoTxt.slice(txtStart, infoTxt.indexOf('\n\n', txtStart));
    const counts = {
      llms: section(llms, 'Pages')
        .split('\n')
        .filter((l) => l.startsWith('- ')).length,
      infoMd: section(infoMd, 'All Pages')
        .split('\n')
        .filter((l) => l.startsWith('- ')).length,
      infoTxt: txtPages.split('\n').filter((l) => l.startsWith('* ')).length,
    };
    expect(counts).toEqual({ llms: siteRoutes.length, infoMd: siteRoutes.length, infoTxt: siteRoutes.length });
  });

  it('info.json readiness_stages names the roadmap stages in order', () => {
    expect(infoJson.readiness_stages).toEqual(['Exploring', 'Planning', 'Implementing', 'Scaling', 'Realizing']);
    expect(infoJson.readiness_stages).toEqual(readinessStages.map((stage) => stage.name));
  });

  it('info.txt lines use the breadcrumb', () => {
    for (const r of siteRoutes) expect(infoTxt, r.path).toContain(`* ${r.breadcrumb}: ${url(r.path)}\n`);
  });
});

describe('framework wording stays on the roadmap entry', () => {
  const banned = /readiness[ _]stage|readiness path|value driver|Exploring, Planning/i;
  const files = { 'llms.txt': llms, 'info.md': infoMd, 'info.txt': infoTxt, 'info.json': JSON.stringify(infoJson, null, 2) };

  it.each(Object.entries(files))('%s has no readiness-stage or value-driver wording outside /ai-strategy-roadmap lines', (_name, text) => {
    // The info.json `readiness_stages` key is a published field; its name alone is allowed.
    const offending = text
      .split('\n')
      .filter((line) => !line.includes('/ai-strategy-roadmap') && line !== '  "readiness_stages": [' && banned.test(line));
    expect(offending).toEqual([]);
  });
});

describe('index.html head block', () => {
  it('keeps the home description copies in sync with routes.ts', () => {
    const home = siteRoutes.find((r) => r.path === '/');
    expect(home).toBeDefined();
    const start = indexHtml.indexOf('<!--head:start-->');
    const end = indexHtml.indexOf('<!--head:end-->');
    expect(start, 'head:start marker').toBeGreaterThan(-1);
    expect(end, 'head:end marker').toBeGreaterThan(start);
    const block = indexHtml.slice(start, end).replace(/\s+/g, ' ');
    const escaped = home!.description
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
    for (const key of ['name="description"', 'property="og:description"', 'name="twitter:description"']) {
      expect(block, key).toContain(`${key} content="${escaped}"`);
    }
  });
});

describe('index.html noscript navigation', () => {
  it('links to the new IA and no removed routes', () => {
    const noscript = indexHtml.slice(indexHtml.indexOf('<noscript>'), indexHtml.indexOf('</noscript>'));
    expect(noscript).toContain('href="/pricing"');
    expect(noscript).toContain('href="/work"');
    for (const old of ['/case-studies', '/projects', '/clients']) expect(noscript).not.toContain(`href="${old}"`);
  });
});
