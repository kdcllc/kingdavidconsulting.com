import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { render } from '../entry-server';
import { CONTACT_STATUS_ROUTES, NOT_FOUND_ROUTE, siteRoutes } from '../site/routes';

const publicDir = resolve(import.meta.dirname, '../../public');
const pages = [...siteRoutes, NOT_FOUND_ROUTE, ...CONTACT_STATUS_ROUTES];
const services = siteRoutes.filter((r) => r.kind === 'service').map((r) => r.path);
const GENERIC = ['learn more', 'read more', 'click here', 'here', 'more', 'details', 'this page'];
const ABOVE_THE_FOLD = ['nav-logo', 'hero-logo', 'contact-accent'];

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

/** Pixel size from a JPEG's first SOF0-SOF15 segment (DHT C4, JPG C8 and DAC CC are not SOF). */
const jpegSize = (data: Buffer): [number, number] | undefined => {
  let at = 2;
  while (at + 9 <= data.length && data[at] === 0xff) {
    const marker = data[at + 1]!;
    if (marker === 0xff) at += 1;
    else if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker))
      return [data.readUInt16BE(at + 7), data.readUInt16BE(at + 5)];
    else if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) at += 2;
    else at += 2 + data.readUInt16BE(at + 2);
  }
  return undefined;
};

const webpSize = (data: Buffer): [number, number] | undefined => {
  const chunk = data.toString('latin1', 12, 16);
  if (chunk === 'VP8 ') return [data.readUInt16LE(26) & 0x3fff, data.readUInt16LE(28) & 0x3fff];
  if (chunk === 'VP8X') return [data.readUIntLE(24, 3) + 1, data.readUIntLE(27, 3) + 1];
  if (chunk !== 'VP8L') return undefined;
  const bits = data.readUInt32LE(21);
  return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1];
};

/** `xml` from its root element on: skips the BOM, whitespace, `<?…?>`, comments and DOCTYPE in linear time. */
const skipProlog = (xml: string): string | undefined => {
  let rest = xml.trimStart(); // trimStart() also drops a BOM
  for (;;) {
    const open = /^(?:<\?|<!--|<!DOCTYPE)/i.exec(rest)?.[0];
    if (!open) return rest;
    const close = open === '<?' ? '?>' : open === '<!--' ? '-->' : '>';
    const end = rest.indexOf(close, open.length);
    if (end < 0) return undefined;
    rest = rest.slice(end + close.length).trimStart();
  }
};

/** Root `<svg>` width and height attributes (unitless or px), else the viewBox size. */
const svgSize = (data: Buffer): [number, number] | undefined => {
  const root = /^<svg\b([^>]*)>/i.exec(skipProlog(data.toString('utf8')) ?? '')?.[1];
  if (root === undefined) return undefined;
  const attr = (name: string) => new RegExp(`\\s${name}\\s*=\\s*["']([^"']*)["']`).exec(root)?.[1]?.trim() ?? '';
  const length = (name: string) => Number(/^(\d*\.?\d+)(?:px)?$/.exec(attr(name))?.[1]);
  const size: [number, number] = [length('width'), length('height')];
  if (size.every((n) => n > 0)) return size;
  const [, , width = 0, height = 0] = attr('viewBox')
    .split(/[\s,]+/)
    .map(Number);
  return width > 0 && height > 0 ? [width, height] : undefined;
};

/** Real pixel size of an image, with the format taken from its magic bytes, not its name. */
const imageSize = (data: Buffer, src: string): [number, number] => {
  const ascii = (from: number, to: number) => data.toString('latin1', from, to);
  let size: [number, number] | undefined;
  if (ascii(0, 8) === '\x89PNG\r\n\x1a\n') size = [data.readUInt32BE(16), data.readUInt32BE(20)];
  else if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') size = webpSize(data);
  else if (data[0] === 0xff && data[1] === 0xd8) size = jpegSize(data);
  else if (/^GIF8[79]a$/.test(ascii(0, 6))) size = [data.readUInt16LE(6), data.readUInt16LE(8)];
  else size = svgSize(data);
  if (!size) throw new Error(`unsupported image format: ${src}`);
  return size;
};

const pixelSize = (src: string): [number, number] => imageSize(readFileSync(resolve(publicDir, `.${src}`)), src);

/** Words an aria-label may use to name where `href` goes; one of them is enough. */
const destinationNames = (href: string): string[] => {
  if (href.startsWith('mailto:')) return ['email'];
  if (href.startsWith('https://')) return new URL(href).hostname.split('.').slice(-2, -1);
  const route = pages.find((r) => r.path === href.split(/[?#]/)[0]);
  return route ? (`${route.breadcrumb} ${route.title}`.toLowerCase().match(/[a-z]{4,}/g) ?? []) : [];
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

  it('has no generic link text and names the destination in icon-only link labels', () => {
    const unnamed = [...page(path).querySelectorAll('a')].filter((a) => {
      const text = a
        .textContent!.toLowerCase()
        .replace(/[^a-z0-9 ]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (text && !GENERIC.includes(text)) return false;
      const label = a.getAttribute('aria-label')?.trim().toLowerCase() ?? '';
      return !destinationNames(a.getAttribute('href') ?? '').some((name) => label.includes(name));
    });
    expect(unnamed.map((a) => a.outerHTML)).toEqual([]);
  });
});

describe('pixelSize', () => {
  const bytes = (length: number, ...parts: [number, number[] | string][]) => {
    const data = Buffer.alloc(length);
    for (const [at, part] of parts) Buffer.from(typeof part === 'string' ? Buffer.from(part, 'latin1') : part).copy(data, at);
    return data;
  };
  const webp = (chunk: string, ...parts: [number, number[]][]) => bytes(30, [0, 'RIFF'], [8, 'WEBP'], [12, chunk], ...parts);

  it.each<[string, Buffer, [number, number]]>([
    ['PNG', bytes(24, [0, '\x89PNG\r\n\x1a\n'], [12, 'IHDR'], [16, [0, 0, 1, 44, 0, 0, 0, 200]]), [300, 200]],
    ['WebP VP8', webp('VP8 ', [26, [44, 1, 200, 0]]), [300, 200]],
    // 14-bit width-1 (299) and height-1 (199), packed little-endian after the 0x2f signature.
    ['WebP VP8L', webp('VP8L', [20, [0x2f, 0x2b, 0xc1, 0x31, 0x00]]), [300, 200]],
    ['WebP VP8X', webp('VP8X', [24, [43, 1, 0, 199, 0, 0]]), [300, 200]],
    [
      'JPEG with APP0 before SOF0',
      Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 11, 8, 0, 200, 1, 44, 1, 1, 0x11, 0]),
      [300, 200],
    ],
    ['GIF', bytes(10, [0, 'GIF89a'], [6, [44, 1, 200, 0]]), [300, 200]],
    ['SVG with a viewBox only', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 200"></svg>'), [300, 200]],
    [
      'SVG with a full prolog',
      Buffer.from('\uFEFF<?xml version="1.0"?>\n<!-- logo -->\n<!doctype svg>\n<svg width="300px" height="200"></svg>'),
      [300, 200],
    ],
  ])('reads a %s header', (_format, data, size) => {
    expect(imageSize(data, '/x')).toEqual(size);
  });

  it('throws on an unknown format', () => {
    expect(() => imageSize(Buffer.from('unknown-data'), '/x.bin')).toThrow('unsupported image format: /x.bin');
  });

  it.each([
    ['comment', '<!--', '--><!--'],
    ['processing instruction', '<?', '?><?'],
  ])('rejects a repeated %s prolog with no <svg in linear time', (_construct, head, unit) => {
    const data = Buffer.from(head + unit.repeat(50_000));
    const start = performance.now();
    expect(() => imageSize(data, '/x.svg')).toThrow('unsupported image format: /x.svg');
    expect(performance.now() - start).toBeLessThan(200);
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
