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
const CONTENT_SIGNAL_LINE = 'Content-Signal: search=yes, ai-input=yes, ai-train=yes';
const MAX_SEARCH_INDEX_GZIP_BYTES = 300_000;
const ORG_ID = `${SITE_ORIGIN}/#organization`;
/** Built files that are read for email addresses; everything else is treated as binary. */
const TEXT_FILE = /\.(html|md|txt|xml|json|webmanifest)$/;
// The lookbehind and lookahead make a match the whole address, never a shorter part of one.
const EMAIL = /(?<![a-z0-9._%+-])[a-z0-9._%+-]+@(?:[a-z0-9-]+\.)+([a-z]{2,})(?![a-z0-9-]|\.[a-z0-9])/gi;
/**
 * Final labels that make `name@2x.png` a file name rather than an address. None is a top-level domain
 * in practice except `.md` (Moldova): missing an address there is an accepted trade-off.
 */
const FILE_EXTENSIONS = new Set(
  'png jpg jpeg webp svg gif avif ico bmp tif tiff js mjs cjs ts tsx css map json md mdx txt xml yml yaml html woff woff2'.split(' '),
);
/**
 * Character references decoded before the email checks, as a browser decodes text content (WHATWG HTML,
 * "Character reference state" and "Numeric character reference state"). A numeric one consumes every
 * following digit (hex digits for `&#x`) and needs no `;`, so `&#x40example` is U+040E then `xample`.
 * Names are case-sensitive, and only legacy names (`amp`, `lt`, ...) decode without `;`.
 */
const CHAR_REFERENCE = /&(?:#[xX]([0-9a-fA-F]+);?|#([0-9]+);?|(commat|colon|period);|(amp|AMP|lt|LT|gt|GT|quot|QUOT|nbsp);?)/g;
const NAMED_REFERENCES: Record<string, string> = {
  commat: '@',
  colon: ':',
  period: '.',
  amp: '&',
  AMP: '&',
  lt: '<',
  LT: '<',
  gt: '>',
  GT: '>',
  quot: '"',
  QUOT: '"',
  nbsp: '\u00a0',
};
/** Top-level folders whose `index.html` is not a post page. */
const NON_POST_DIRS = new Set(['page', 'tag', 'tags', 'archive', 'search']);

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

/** The slug of `<slug>/index.html`; static, tag, topic, archive and search pages are not posts. */
function postSlug(file: string): string | undefined {
  const slug = /^([^/]+)\/index\.html$/.exec(file)?.[1];
  return slug === undefined || NON_POST_DIRS.has(slug) ? undefined : slug;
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

/** Every parsed JSON-LD script; one that does not parse is left out. */
function jsonLd(root: HTMLElement): unknown[] {
  return root.querySelectorAll('script[type="application/ld+json"]').flatMap((script) => {
    try {
      return [JSON.parse(script.rawText) as unknown];
    } catch {
      return [];
    }
  });
}

/** The nodes of one type at the top level or in an `@graph`. */
function nodesOfType(value: unknown, type: string): Record<string, unknown>[] {
  if (Array.isArray(value)) return value.flatMap((item) => nodesOfType(item, type));
  if (value === null || typeof value !== 'object') return [];
  const node = value as Record<string, unknown>;
  return node['@type'] === type ? [node] : nodesOfType(node['@graph'], type);
}

/** Whether any node, however deeply nested, is a Person. */
function hasPerson(value: unknown): boolean {
  if (value === null || typeof value !== 'object') return false;
  if ([(value as Record<string, unknown>)['@type']].flat().includes('Person')) return true;
  return Object.values(value).some(hasPerson);
}

function checkPost(root: HTMLElement, report: Report): void {
  const serviceUrls = SERVICE_PATHS.map((servicePath) => SITE_ORIGIN + servicePath);
  const linksService = root.querySelectorAll('a').some((a) => {
    const href = a.getAttribute('href') ?? '';
    return serviceUrls.some((url) => href === url || ['/', '?', '#'].some((next) => href.startsWith(url + next)));
  });
  if (!linksService) report('no link to a service page');

  const postings = nodesOfType(jsonLd(root), 'BlogPosting');
  if (postings.length === 0) report('no BlogPosting JSON-LD that parses');
  const author = (posting: Record<string, unknown>) => (posting.author as Record<string, unknown> | undefined)?.['@id'];
  if (postings.some((posting) => author(posting) !== ORG_ID)) report(`BlogPosting author is not ${ORG_ID}`);
  if (!root.querySelector('meta[property="article:published_time"]')) report('missing article:published_time');
}

/** A root-relative link, without its query and fragment, must reach a file or a folder's index.html. */
function checkLinks(root: HTMLElement, files: ReadonlyMap<string, Buffer>, report: Report): void {
  const hrefs = [
    ...root.querySelectorAll('a').map((a) => a.getAttribute('href') ?? ''),
    // The pagination hints are written as absolute URLs of this blog.
    ...root.querySelectorAll('link[rel="prev"], link[rel="next"]').map((link) => {
      const href = link.getAttribute('href') ?? '';
      return href.startsWith(`${BLOG_ORIGIN}/`) ? href.slice(BLOG_ORIGIN.length) : href;
    }),
  ];
  for (const href of new Set(hrefs)) {
    if (!href.startsWith('/') || href.startsWith('//')) continue;
    const target = distPath(href.replace(/[?#].*$/, ''), 'index.html');
    if (!inDist(target, files)) report(`link "${href}" is not a file in dist`);
  }
}

/** Whether a dist path is a file, or a folder with an index.html. */
function inDist(target: string | undefined, files: ReadonlyMap<string, Buffer>): boolean {
  return target !== undefined && (files.has(target) || files.has(path.posix.join(target, 'index.html')));
}

/** The links a visitor sees in the list that a CollectionPage describes, as absolute URLs. */
function visibleList(file: string, root: HTMLElement): string[] {
  const selector = root.querySelector('ul.topic-list')
    ? 'ul.topic-list li > a'
    : root.querySelector('ul.archive-list')
      ? 'ul.archive-list li > a'
      : 'article.card .card-title a';
  return root.querySelectorAll(selector).map((a) => new URL(a.getAttribute('href') ?? '', pageUrl(file)).href);
}

function checkBannedHosts(content: string, report: Report): void {
  for (const host of BANNED_HOSTS) if (content.includes(host)) report(`contains ${host}`);
}

/** A CollectionPage must have an ItemList, which must be well numbered, reach dist and match the page. */
function checkItemList(file: string, root: HTMLElement, files: ReadonlyMap<string, Buffer>, report: Report): void {
  for (const page of nodesOfType(jsonLd(root), 'CollectionPage')) {
    const list = page.mainEntity as Record<string, unknown> | undefined;
    if (list?.['@type'] !== 'ItemList') {
      report('CollectionPage has no mainEntity ItemList');
      continue;
    }
    const items = [list.itemListElement ?? []].flat() as { position?: unknown; url?: unknown }[];
    if (list.numberOfItems !== items.length) {
      report(`ItemList numberOfItems is ${String(list.numberOfItems)}, but it has ${items.length} items`);
    }
    if (items.some((item, index) => item.position !== index + 1)) report(`ItemList positions are not 1..${items.length} in order`);
    const urls = items.map((item) => String(item.url));
    for (const url of urls) {
      if (!url.startsWith(`${BLOG_ORIGIN}/`)) report(`ItemList url "${url}" is not an absolute URL of this blog`);
      else if (!inDist(distPath(url, file), files)) report(`ItemList url "${url}" is not a file in dist`);
    }
    const visible = visibleList(file, root);
    if (visible.length !== urls.length || visible.some((url, index) => url !== urls[index])) {
      report('ItemList differs from the visible list');
    }
  }
}

function decodeReferences(content: string): string {
  return content.replace(CHAR_REFERENCE, (reference, hex?: string, decimal?: string, name?: string, legacy?: string) => {
    const named = name ?? legacy;
    if (named !== undefined) return NAMED_REFERENCES[named]!;
    const code = hex === undefined ? Number(decimal) : parseInt(hex, 16);
    return code <= 0x10ffff ? String.fromCodePoint(code) : reference;
  });
}

function checkEmails(raw: string, report: Report): void {
  const content = decodeReferences(raw);
  const addresses = [...content.matchAll(EMAIL)].filter(
    // `git@host` is an SSH remote, not a mailbox.
    (match) => !FILE_EXTENSIONS.has(match[1]!.toLowerCase()) && !/^git@/i.test(match[0]),
  );
  for (const address of new Set(addresses.map((match) => match[0]))) report(`contains an email address "${address}"`);
  if (/mailto:/i.test(content)) report('contains a mailto: link');
}

function checkPersons(root: HTMLElement, report: Report): void {
  if (hasPerson(jsonLd(root))) report('JSON-LD has a Person node');
}

interface PageHead {
  file: string;
  noindex: boolean;
  title: string;
  description: string;
}

function checkPage(file: string, root: HTMLElement, files: ReadonlyMap<string, Buffer>, report: Report): PageHead {
  const robots = root.querySelector('meta[name="robots"]')?.getAttribute('content') ?? '';
  const noindex = robots.includes('noindex');

  const h1s = root.querySelectorAll('h1');
  if (h1s.length !== 1) report(`expected exactly one <h1>, found ${h1s.length}`);
  for (const h1 of h1s) {
    const words = h1.text.trim().split(/\s+/).length;
    if (words > MAX_H1_WORDS) report(`<h1> has ${words} words, at most ${MAX_H1_WORDS}`);
  }

  if (!noindex) {
    const canonicals = root.querySelectorAll('link[rel="canonical"]');
    if (canonicals.length !== 1) report(`expected exactly one canonical link, found ${canonicals.length}`);
    else {
      const href = canonicals[0]!.getAttribute('href') ?? '';
      if (href !== pageUrl(file)) report(`canonical is "${href}", expected "${pageUrl(file)}"`);
    }
    if (!robots.includes('max-image-preview:large')) report('robots meta lacks max-image-preview:large');
    if (!root.querySelector('meta[property="og:locale"]')) report('missing og:locale');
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
  else if (URL.canParse(image, pageUrl(file)) && new URL(image, pageUrl(file)).origin !== BLOG_ORIGIN) {
    report(`og:image "${image}" is not on ${BLOG_ORIGIN}`);
  } else if (!files.has(distPath(image, file) ?? '')) report(`og:image "${image}" is not a file in dist`);

  if (postSlug(file)) checkPost(root, report);
  checkInlineScripts(root, report);
  checkPersons(root, report);
  checkLinks(root, files, report);
  checkItemList(file, root, files, report);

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
  return { file, noindex, title, description };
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

type FileReport = (file: string, message: string) => void;

/** Reports each group of indexable pages that share a value once, on its first page. */
function checkUnique(heads: PageHead[], key: 'title' | 'description', label: string, report: FileReport): void {
  const groups = new Map<string, string[]>();
  for (const head of heads) {
    if (head.noindex || !head[key]) continue;
    groups.set(head[key], [...(groups.get(head[key]) ?? []), head.file]);
  }
  for (const [value, [first, ...others]] of groups) {
    if (others.length > 0) report(first!, `duplicate ${label} "${value}", also on ${others.join(', ')}`);
  }
}

function checkSearchIndex(data: Buffer, posts: string[], report: Report): void {
  let docs: unknown;
  try {
    docs = JSON.parse(data.toString('utf8'));
  } catch {
    docs = undefined;
  }
  if (!Array.isArray(docs)) report('does not parse as a JSON array');
  else if (docs.length !== posts.length) report(`has ${docs.length} entries, expected one per post page (${posts.length})`);
  if (Array.isArray(docs)) {
    docs.forEach((doc, index) => {
      const minutes = (doc as { minutes?: unknown } | null)?.minutes;
      if (!Number.isInteger(minutes) || (minutes as number) < 1) report(`entry ${index + 1} has no positive integer "minutes"`);
    });
  }
  const bytes = gzipSync(data).length;
  if (bytes > MAX_SEARCH_INDEX_GZIP_BYTES) report(`is ${bytes} gzip bytes, at most ${MAX_SEARCH_INDEX_GZIP_BYTES}`);
}

function checkSite(files: ReadonlyMap<string, Buffer>, heads: PageHead[], report: FileReport): void {
  const text = (file: string) => {
    const data = files.get(file);
    if (!data) report(file, 'missing');
    return data?.toString('utf8');
  };

  const sitemap = text('sitemap.xml');
  if (sitemap !== undefined) {
    const locs = [...sitemap.matchAll(/<loc>([^<]*)<\/loc>/g)].map((match) => match[1]!.trim());
    for (const { file, noindex } of heads) {
      const url = pageUrl(file);
      const count = locs.filter((loc) => loc === url).length;
      if (noindex) {
        if (count > 0) report('sitemap.xml', `lists ${url}, which is noindex`);
      } else if (count !== 1) report('sitemap.xml', `lists ${url} ${count} times, expected 1`);
    }
    for (const loc of new Set(locs)) {
      const route = loc.startsWith(`${BLOG_ORIGIN}/`) ? loc.slice(BLOG_ORIGIN.length + 1) : undefined;
      const file = route === '' ? 'index.html' : `${route}/index.html`;
      if (route === undefined || !files.has(file)) report('sitemap.xml', `lists ${loc}, which has no HTML file`);
    }
  }

  const rss = text('rss.xml');
  if (rss !== undefined && !isWellFormedXml(rss)) report('rss.xml', 'does not parse as XML');

  const robots = text('robots.txt');
  if (robots !== undefined) {
    const lines = robots.split(/\r?\n/);
    for (const line of [SITEMAP_LINE, CONTENT_SIGNAL_LINE]) {
      if (!lines.includes(line)) report('robots.txt', `missing line "${line}"`);
    }
  }

  const posts = heads.flatMap(({ file }) => postSlug(file) ?? []);
  for (const slug of posts) {
    if (!files.has(`${slug}.md`)) report(`${slug}/index.html`, `missing sibling ${slug}.md`);
  }

  const index = files.get('search-index.json');
  if (index) checkSearchIndex(index, posts, (message) => report('search-index.json', message));
  else report('search-index.json', 'missing');

  const llms = text('llms.txt');
  if (llms !== undefined) {
    for (const slug of posts) {
      const url = `${BLOG_ORIGIN}/${slug}.md`;
      if (!llms.includes(`(${url})`)) report('llms.txt', `missing post ${url}`);
    }
  }

  checkUnique(heads, 'title', '<title>', report);
  checkUnique(heads, 'description', 'meta description', report);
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

  const heads: PageHead[] = [];
  for (const [file, data] of files) {
    const reportFile: Report = (message) => report(file, message);
    if (TEXT_FILE.test(file)) checkEmails(data.toString('utf8'), reportFile);
    if (file === '404.html') {
      const root = parseHtml(data.toString('utf8'));
      checkInlineScripts(root, reportFile);
      checkPersons(root, reportFile);
      checkLinks(root, files, reportFile);
      checkBannedHosts(data.toString('utf8'), reportFile);
      continue;
    }
    if (file.endsWith('.html')) {
      heads.push(checkPage(file, parseHtml(data.toString('utf8')), files, reportFile));
    }
    if (/\.(html|md|xml)$/.test(file)) checkBannedHosts(data.toString('utf8'), reportFile);
  }
  // An empty or wrong directory must not pass.
  if (heads.length === 0) report(dist, 'no HTML pages');
  checkSite(files, heads, report);
  return { failures, pages: heads.length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { failures, pages } = await verifyDist(parseVerifyArgs(process.argv.slice(2)));
  for (const failure of failures) console.error(failure);
  if (failures.length > 0) process.exitCode = 1;
  else console.log(`verify-dist: ok ${pages} pages`);
}
