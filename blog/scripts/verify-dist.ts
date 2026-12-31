// SEO and performance gates for the built blog. Exits 1 after printing every failure.
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { gzipSync } from 'node:zlib';
import { parse, type HTMLElement } from 'node-html-parser';
import { BLOG_ORIGIN, SERVICE_PATHS, SITE_ORIGIN } from '../../api/src/shared/blogPost';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const MAX_H1_WORDS = 20;
const MAX_TITLE = 65;
const MIN_DESCRIPTION = 50;
const MAX_DESCRIPTION = 160;
const MAX_JS_GZIP_BYTES = 4096;
const BANNED_HOSTS = ['cdn.hashnode.com', 'hashnode.dev'];
const SITEMAP_LINE = `Sitemap: ${BLOG_ORIGIN}/sitemap.xml`;

type Report = (message: string) => void;

export interface VerifyResult {
  /** Full output lines, `verify-dist: <file>: <message>`. */
  failures: string[];
  /** Checked HTML pages; 404.html is not counted. */
  pages: number;
}

/** `--dist`; a relative path resolves against the repo root. */
export function parseVerifyArgs(argv: string[]): string {
  const { values } = parseArgs({ args: argv, options: { dist: { type: 'string' } } });
  return path.resolve(REPO_ROOT, values.dist ?? 'blog/dist');
}

function pageUrl(file: string): string {
  const route = file.replace(/(^|\/)index\.html$/, '').replace(/\.html$/, '');
  return `${BLOG_ORIGIN}/${route}`;
}

/** The slug of `<slug>/index.html`; `page/` holds static pages, not posts. */
function postSlug(file: string): string | undefined {
  const slug = /^([^/]+)\/index\.html$/.exec(file)?.[1];
  return slug === 'page' ? undefined : slug;
}

// `pre` is left out of blockTextElements so that elements inside it are checked too.
const parseHtml = (html: string) => parse(html, { blockTextElements: { script: true, noscript: true, style: true } });

/** The dist-relative file a URL found on `file` points at. */
function distPath(url: string, file: string): string | undefined {
  try {
    return decodeURIComponent(new URL(url, pageUrl(file)).pathname).slice(1);
  } catch {
    return undefined;
  }
}

const isLocal = (src: string) => src.startsWith(`${BLOG_ORIGIN}/`) || !/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(src);

function checkInlineScripts(root: HTMLElement, report: Report): void {
  const inline = root
    .querySelectorAll('script')
    .some((script) => !script.getAttribute('src') && script.getAttribute('type') !== 'application/ld+json');
  if (inline) report('inline script');
}

function isBlogPosting(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(isBlogPosting);
  if (value === null || typeof value !== 'object') return false;
  const node = value as Record<string, unknown>;
  return node['@type'] === 'BlogPosting' || isBlogPosting(node['@graph']);
}

function checkPost(root: HTMLElement, report: Report): void {
  const serviceUrls = SERVICE_PATHS.map((servicePath) => SITE_ORIGIN + servicePath);
  const linksService = root.querySelectorAll('a').some((a) => {
    const href = a.getAttribute('href') ?? '';
    return serviceUrls.some((url) => href === url || ['/', '?', '#'].some((next) => href.startsWith(url + next)));
  });
  if (!linksService) report('no link to a service page');

  const hasPosting = root.querySelectorAll('script[type="application/ld+json"]').some((script) => {
    try {
      return isBlogPosting(JSON.parse(script.rawText));
    } catch {
      return false;
    }
  });
  if (!hasPosting) report('no BlogPosting JSON-LD that parses');
}

function checkPage(file: string, root: HTMLElement, files: ReadonlyMap<string, Buffer>, report: Report): void {
  const h1s = root.querySelectorAll('h1');
  if (h1s.length !== 1) report(`expected exactly one <h1>, found ${h1s.length}`);
  for (const h1 of h1s) {
    const words = h1.text.trim().split(/\s+/).length;
    if (words > MAX_H1_WORDS) report(`<h1> has ${words} words, at most ${MAX_H1_WORDS}`);
  }

  const canonicals = root.querySelectorAll('link[rel="canonical"]');
  if (canonicals.length !== 1) report(`expected exactly one canonical link, found ${canonicals.length}`);
  else {
    const href = canonicals[0]!.getAttribute('href') ?? '';
    if (href !== pageUrl(file)) report(`canonical is "${href}", expected "${pageUrl(file)}"`);
  }

  const title = root.querySelector('title')?.text.trim() ?? '';
  if (!title) report('missing <title>');
  else if (title.length > MAX_TITLE) report(`<title> has ${title.length} characters, at most ${MAX_TITLE}`);
  const description = root.querySelector('meta[name="description"]')?.getAttribute('content')?.trim() ?? '';
  if (description.length < MIN_DESCRIPTION || description.length > MAX_DESCRIPTION) {
    report(`meta description has ${description.length} characters, expected ${MIN_DESCRIPTION}-${MAX_DESCRIPTION}`);
  }

  const image = root.querySelector('meta[property="og:image"]')?.getAttribute('content');
  if (!image) report('missing og:image');
  else if (!files.has(distPath(image, file) ?? '')) report(`og:image "${image}" is not a file in dist`);

  if (postSlug(file)) checkPost(root, report);
  checkInlineScripts(root, report);

  let jsBytes = 0;
  for (const script of root.querySelectorAll('script')) {
    const src = script.getAttribute('src');
    if (!src || !isLocal(src)) continue;
    const data = files.get(distPath(src, file) ?? '');
    if (data) jsBytes += gzipSync(data).length;
    else report(`script "${src}" is not a file in dist`);
  }
  if (jsBytes > MAX_JS_GZIP_BYTES) report(`JavaScript is ${jsBytes} gzip bytes, at most ${MAX_JS_GZIP_BYTES}`);

  for (const img of root.querySelectorAll('img')) {
    const missing = ['width', 'height', 'alt'].filter((name) => !img.getAttribute(name)?.trim());
    if (missing.length > 0) report(`<img src="${img.getAttribute('src') ?? ''}"> is missing ${missing.join(', ')}`);
  }
}

const XML_TOKEN =
  /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<(\/?)([A-Za-z_][\w.:-]*)((?:\s+[A-Za-z_][\w.:-]*\s*=\s*(?:"[^"<]*"|'[^'<]*'))*)\s*(\/?)>|([^<]+)|</g;
const BARE_AMPERSAND = /&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[\da-fA-F]+);)/;

/** Well-formedness of the XML subset a feed uses (no DOCTYPE): matched tags, one root, escaped text. */
function isWellFormedXml(xml: string): boolean {
  const open: string[] = [];
  let roots = 0;
  for (const [token, closing, name, attributes = '', selfClosing, text] of xml.matchAll(XML_TOKEN)) {
    if (token === '<') return false;
    if (text !== undefined) {
      if (BARE_AMPERSAND.test(text) || (open.length === 0 && text.trim() !== '')) return false;
    } else if (name !== undefined) {
      if (BARE_AMPERSAND.test(attributes)) return false;
      if (closing) {
        if (open.pop() !== name) return false;
      } else {
        if (open.length === 0) roots += 1;
        if (!selfClosing) open.push(name);
      }
    }
  }
  return roots === 1 && open.length === 0;
}

function checkSite(files: ReadonlyMap<string, Buffer>, pages: string[], report: (file: string, message: string) => void): void {
  const text = (file: string) => {
    const data = files.get(file);
    if (!data) report(file, 'missing');
    return data?.toString('utf8');
  };

  const sitemap = text('sitemap.xml');
  if (sitemap !== undefined) {
    const locs = [...sitemap.matchAll(/<loc>([^<]*)<\/loc>/g)].map((match) => match[1]!.trim());
    for (const url of pages.map(pageUrl)) {
      const count = locs.filter((loc) => loc === url).length;
      if (count !== 1) report('sitemap.xml', `lists ${url} ${count} times, expected 1`);
    }
  }

  const rss = text('rss.xml');
  if (rss !== undefined && !isWellFormedXml(rss)) report('rss.xml', 'does not parse as XML');

  const robots = text('robots.txt');
  if (robots !== undefined && !robots.split(/\r?\n/).includes(SITEMAP_LINE)) report('robots.txt', `missing line "${SITEMAP_LINE}"`);

  for (const file of pages) {
    const slug = postSlug(file);
    if (slug && !files.has(`${slug}.md`)) report(file, `missing sibling ${slug}.md`);
  }
}

async function readDist(dist: string): Promise<Map<string, Buffer>> {
  const entries = await readdir(dist, { recursive: true, withFileTypes: true });
  const names = entries
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(dist, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'))
    .sort();
  return new Map(await Promise.all(names.map(async (name) => [name, await readFile(path.join(dist, name))] as const)));
}

export async function verifyDist(dist: string): Promise<VerifyResult> {
  const failures: string[] = [];
  const report = (file: string, message: string) => failures.push(`verify-dist: ${file}: ${message}`);

  let files: Map<string, Buffer>;
  try {
    files = await readDist(dist);
  } catch (error) {
    report(dist, `cannot read: ${error instanceof Error ? error.message : String(error)}`);
    return { failures, pages: 0 };
  }

  const pages: string[] = [];
  for (const [file, data] of files) {
    const reportFile: Report = (message) => report(file, message);
    if (file === '404.html') {
      checkInlineScripts(parseHtml(data.toString('utf8')), reportFile);
      continue;
    }
    if (file.endsWith('.html')) {
      pages.push(file);
      checkPage(file, parseHtml(data.toString('utf8')), files, reportFile);
    }
    if (/\.(html|md|xml)$/.test(file)) {
      const content = data.toString('utf8');
      for (const host of BANNED_HOSTS) if (content.includes(host)) reportFile(`contains ${host}`);
    }
  }
  // An empty or wrong directory must not pass.
  if (pages.length === 0) report(dist, 'no HTML pages');
  checkSite(files, pages, report);
  return { failures, pages: pages.length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { failures, pages } = await verifyDist(parseVerifyArgs(process.argv.slice(2)));
  for (const failure of failures) console.error(failure);
  if (failures.length > 0) process.exitCode = 1;
  else console.log(`verify-dist: ok ${pages} pages`);
}
