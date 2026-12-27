import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { render } from '../entry-server';
import { CONTACT_STATUS_ROUTES, NOT_FOUND_ROUTE, siteRoutes } from '../site/routes';

const publicDir = resolve(import.meta.dirname, '../../public');
const pages = [...siteRoutes, NOT_FOUND_ROUTE, ...CONTACT_STATUS_ROUTES];
const services = siteRoutes.filter((r) => r.kind === 'service').map((r) => r.path);
const GENERIC = ['learn more', 'read more', 'click here', 'here', 'more', 'details', 'this page'];
const ABOVE_THE_FOLD = ['nav-logo', 'hero-logo'];

const cache = new Map<string, Document>();
const page = (path: string): Document => {
  let doc = cache.get(path);
  if (!doc) {
    doc = new DOMParser().parseFromString(render(path), 'text/html');
    cache.set(path, doc);
  }
  return doc;
};

/** Internal link targets (path only, without query or hash) under `selector`. */
const linkPaths = (path: string, selector: string): Set<string> =>
  new Set([...page(path).querySelectorAll(`${selector} a[href^="/"]`)].map((a) => a.getAttribute('href')!.split(/[?#]/)[0]!));

/** Real pixel size of a PNG or WebP under app/public. */
const pixelSize = (src: string): [number, number] => {
  const data = readFileSync(resolve(publicDir, `.${src}`));
  if (src.endsWith('.png')) return [data.readUInt32BE(16), data.readUInt32BE(20)];
  const chunk = data.toString('latin1', 12, 16);
  if (chunk === 'VP8 ') return [data.readUInt16LE(26) & 0x3fff, data.readUInt16LE(28) & 0x3fff];
  if (chunk === 'VP8X') return [data.readUIntLE(24, 3) + 1, data.readUIntLE(27, 3) + 1];
  const bits = data.readUInt32LE(21);
  return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1];
};

describe.each(pages)('on-page basics of $path', ({ path }) => {
  it('has exactly one h1 and skips no heading level', () => {
    const levels = [...page(path).querySelectorAll('h1, h2, h3, h4, h5, h6')].map((h) => Number(h.tagName[1]));
    expect(levels.filter((level) => level === 1)).toHaveLength(1);
    expect(levels.filter((level, i) => level > (levels[i - 1] ?? 0) + 1)).toEqual([]);
  });

  it('gives every image alt text and its real aspect ratio, lazy below the fold', () => {
    const images = [...page(path).querySelectorAll('img')];
    expect(images.length).toBeGreaterThan(0);
    for (const img of images) {
      const src = img.getAttribute('src')!;
      expect(img.hasAttribute('alt'), src).toBe(true);
      const width = img.getAttribute('width') ?? '';
      const height = img.getAttribute('height') ?? '';
      expect([width, height], src).toEqual([expect.stringMatching(/^[1-9]\d*$/), expect.stringMatching(/^[1-9]\d*$/)]);
      const [realWidth, realHeight] = pixelSize(src);
      expect(Number(width) / Number(height), src).toBeCloseTo(realWidth / realHeight, 2);
      if (ABOVE_THE_FOLD.some((name) => img.classList.contains(name))) {
        expect(img.getAttribute('loading'), src).not.toBe('lazy');
      } else {
        expect(img.getAttribute('loading'), src).toBe('lazy');
        expect(img.getAttribute('decoding'), src).toBe('async');
      }
    }
  });

  it('has no generic link text', () => {
    const generic = [...page(path).querySelectorAll('a')].filter((a) => {
      const text = a
        .textContent!.toLowerCase()
        .replace(/[^a-z ]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
      const label = a.getAttribute('aria-label')?.trim().toLowerCase();
      return GENERIC.includes(text) && (!label || GENERIC.includes(label));
    });
    expect(generic.map((a) => a.outerHTML)).toEqual([]);
  });
});

describe('image text alternatives', () => {
  it.each([
    ['/', 'img.nav-logo', 'King David Consulting LLC'],
    ['/', 'img.hero-logo', 'King David Consulting LLC'],
    ['/', 'img.footer-logo', 'King David Consulting LLC'],
    ['/contact', 'img.contact-accent', ''],
    ['/work', 'img[src$="/microsoft.webp"]', 'Microsoft logo'],
  ])('%s %s has the expected alt', (path, selector, alt) => {
    expect(page(path).querySelector(selector)?.getAttribute('alt')).toBe(alt);
  });
});

describe('internal links', () => {
  it.each(services)('%s links to pricing, contact and two other services', (path) => {
    const links = linkPaths(path, 'main');
    expect([...links]).toEqual(expect.arrayContaining(['/pricing', '/contact']));
    expect(services.filter((other) => other !== path && links.has(other)).length).toBeGreaterThanOrEqual(2);
  });

  it('/services links to every service route', () => {
    expect([...linkPaths('/services', 'main')]).toEqual(expect.arrayContaining(services));
  });

  it('reaches every site route from the home page within two link hops', () => {
    const oneHop = linkPaths('/', 'body');
    const known = new Set(siteRoutes.map((r) => r.path));
    const reachable = new Set(['/', ...oneHop]);
    for (const path of oneHop) {
      if (known.has(path)) linkPaths(path, 'body').forEach((next) => reachable.add(next));
    }
    expect(siteRoutes.map((r) => r.path).filter((path) => !reachable.has(path))).toEqual([]);
  });

  it.each([
    ['/microsoft-copilot-consulting', '/for-ministries', 'technology consulting for ministries', 'Churches and nonprofits can see'],
    ['/ai-agent-development-azure', '/dotnet-modernization', '.NET modernization services', 'work with an older application, see'],
    ['/dotnet-modernization', '/azure-cost-optimization', 'Azure cost optimization', 'running costs are the concern after the move, see'],
    ['/azure-cost-optimization', '/dotnet-modernization', '.NET modernization services', 'an older application drives the bill, see'],
  ])('%s names its related link to %s', (path, href, text, sentence) => {
    const link = [...page(path).querySelectorAll(`main p a[href="${href}"]`)].find((a) => a.textContent === text);
    expect(link).toBeDefined();
    expect(link!.parentElement!.textContent).toContain(`${sentence} ${text}.`);
    expect([...page(path).querySelectorAll('main h2')].map((h) => h.textContent)).toContain('Related services');
  });
});
