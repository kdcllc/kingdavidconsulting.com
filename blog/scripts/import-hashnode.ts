// Re-runnable import of the Hashnode blog into blog/content/ (posts, pages and images). GET requests only.
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { NodeType, parse, type HTMLElement, type Node } from 'node-html-parser';
import sharp from 'sharp';
import {
  BLOG_ORIGIN,
  parsePost,
  serializePost,
  SITE_ORIGIN,
  SLUG_RE,
  validateFrontmatter,
  type PostFrontmatter,
} from '../../api/src/shared/blogPost';

const TIMEOUT_MS = 20_000;
const SEO_TITLE_MAX = 65;
const DESCRIPTION_MAX = 160;
const MAX_WIDTH = 1600;

const POST_SERVICES: Readonly<Record<string, string[]>> = {
  'how-to-hire-a-forward-deployed-engineer': ['/for-ministries', '/forward-deployed-engineer'],
  'forward-deployed-engineer-microsoft-partner-consulting': ['/microsoft-copilot-consulting', '/forward-deployed-engineer'],
  'agent-kit-for-teams-announcing-commercial-support-for-kdcllc-skills': ['/agent-kit'],
  'how-agent-kit-built-shir': ['/agent-kit'],
  'why-i-built-agent-kit': ['/agent-kit'],
  'design-patterns-for-agentic-ai-systems': ['/ai-agent-development-azure'],
  'ai-agentic-design-pattern-prompt-chaining': ['/ai-agent-development-azure'],
  'turning-sec-filings-into-ai-fuel-inside-moedimedgars-mcp-powered-gateway-to-edgar': ['/ai-agent-development-azure'],
  'streamline-your-dev-workflow-with-azure-ai-cli-and-ai-agents-boost-productivity-and-cut-costs': ['/azure-cost-optimization'],
  'scheduling-generative-ai-jobs-inside-azure-container-apps': ['/azure-cost-optimization'],
  'migrate-from-automapper-to-moedimmapper-faster-safer-easier-to-debug': ['/dotnet-modernization'],
  'simplifying-task-scheduling-in-net-core-with-cronscheduleraspnetcore-and-generative-ai': ['/dotnet-modernization'],
  'introducing-azure-rbac-role-matching-skill-md-a-practical-path-to-least-privilege-access': ['/azure-migration-modernization'],
  'deploying-ravendb-accelerator-to-azure-container-apps-using-azd-up': ['/azure-migration-modernization'],
  'ollama-model-manager-local-llm-ops': ['/ai-agent-development-azure'],
  'unleashing-the-power-of-generative-ai-why-ravendb-is-your-ultimate-database-solution': ['/azure-migration-modernization'],
};

const PAGE_SERVICES: Readonly<Record<string, string[]>> = {
  about: ['/forward-deployed-engineer'],
  sponsor: ['/agent-kit'],
};

export interface ImportOptions {
  origin?: string;
  only?: string;
  dryRun?: boolean;
  /** The content directory holding posts/, pages/ and images/. */
  contentDir?: string;
  fetch?: typeof fetch;
  now?: () => Date;
  log?: (message: string) => void;
}

export interface ImportResult {
  written: string[];
  skipped: { url: string; reason: string }[];
  errors: string[];
  warnings: string[];
}

interface Response20 {
  status: number;
  type: string;
  bytes: Buffer;
}

interface Run {
  origin: string;
  contentDir: string;
  dryRun: boolean;
  now: () => Date;
  get: (url: string) => Promise<Response20>;
  warn: (message: string) => void;
  /** Source URL to the name of the converted image and its bytes. */
  images: Map<string, { name: string; data: Buffer }>;
}

function getter(fetcher: typeof fetch) {
  const once = async (url: string): Promise<Response20> => {
    const response = await fetcher(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (response.status >= 500 || response.status === 429) throw new Error(`GET ${url}: ${response.status}`);
    return {
      status: response.status,
      type: response.headers.get('content-type') ?? '',
      bytes: Buffer.from(await response.arrayBuffer()),
    };
  };
  return (url: string): Promise<Response20> => once(url).catch(() => once(url));
}

async function getText(run: Run, url: string): Promise<string> {
  const response = await run.get(url);
  if (response.status !== 200) throw new Error(`GET ${url}: ${response.status}`);
  return response.bytes.toString('utf8');
}

const parseHtml = (html: string): HTMLElement => parse(html, { blockTextElements: { script: true, style: true } });

const collapse = (text: string): string => text.replace(/\s+/g, ' ').trim();

function cutAtWord(text: string, max: number): string {
  if (text.length <= max) return text;
  const head = text.slice(0, max + 1);
  const space = head.lastIndexOf(' ');
  return space > 0 ? head.slice(0, space) : text.slice(0, max);
}

/** At most 160 characters, ending on a whole word with no ellipsis or dangling punctuation. */
export function trimDescription(text: string): string {
  const clean = collapse(text).replace(/(?:\s*(?:…|\.{3}))+$/, '');
  return cutAtWord(clean, DESCRIPTION_MAX).replace(/[\s,;:(&[|–—-]+$/, '');
}

export function seoTitleFor(headline: string, pageTitle: string, publication: string): string {
  let title = collapse(pageTitle);
  for (const separator of [' - ', ' | ']) {
    const suffix = `${separator}${publication}`;
    if (publication && title.endsWith(suffix)) title = title.slice(0, -suffix.length).trim();
  }
  if (title && title.length <= SEO_TITLE_MAX) return title;
  return cutAtWord(headline, SEO_TITLE_MAX).replace(/[\s.,;:!?(&|–—-]+$/, '');
}

// --- images -----------------------------------------------------------------

/** Linear scan for an `<svg` root after an optional XML declaration, comments and doctype. */
function startsWithSvgTag(head: string): boolean {
  const text = head.toLowerCase();
  const space = /\s*/y;
  const skipSpace = (from: number): number => {
    space.lastIndex = from;
    space.test(text);
    return space.lastIndex;
  };
  /** The index after the construct at `at` and its trailing space, or `at` when there is none. */
  const skip = (at: number, open: string, close: string): number => {
    if (!text.startsWith(open, at)) return at;
    const end = text.indexOf(close, at + open.length);
    return end === -1 ? at : skipSpace(end + close.length);
  };

  let at = skip(skipSpace(0), '<?xml', '>');
  for (let next = skip(at, '<!--', '-->'); next !== at; next = skip(at, '<!--', '-->')) at = next;
  at = skip(at, '<!doctype svg', '>');
  return /^<svg[\s>]/.test(text.slice(at));
}

export const isSvg = (response: Pick<Response20, 'type' | 'bytes'>): boolean =>
  response.type.includes('svg') || startsWithSvgTag(response.bytes.toString('utf8', 0, 1000));

/** Download and convert one image; nothing is written until the whole entry succeeds. */
async function image(run: Run, url: string): Promise<string> {
  let found = run.images.get(url);
  if (!found) {
    const response = await run.get(url);
    if (response.status !== 200) throw new Error(`GET ${url}: ${response.status}`);
    const hash = createHash('sha256').update(response.bytes).digest('hex').slice(0, 12);
    if (isSvg(response)) {
      const text = response.bytes.toString('utf8');
      if (/<script|(?<![\w-])on\w+\s*=/i.test(text)) throw new Error(`${url}: unsafe SVG (script or event handler)`);
      found = { name: `${hash}.svg`, data: response.bytes };
    } else {
      const animated = ((await sharp(response.bytes).metadata()).pages ?? 1) > 1;
      const source = sharp(response.bytes, { animated });
      const data = await (animated ? source : source.autoOrient())
        .resize({ width: MAX_WIDTH, withoutEnlargement: true })
        .webp({ quality: 80 })
        .toBuffer();
      found = { name: `${hash}.webp`, data };
    }
    run.images.set(url, found);
  }
  return `/images/${found.name}`;
}

async function writeImages(run: Run, references: string[]): Promise<void> {
  const dir = path.join(run.contentDir, 'images');
  await mkdir(dir, { recursive: true });
  const wanted = new Set(references.map((reference) => reference.slice('/images/'.length)));
  for (const { name, data } of run.images.values()) {
    if (!wanted.has(name)) continue;
    // The name is the source hash, so an existing file is already this image.
    await writeFile(path.join(dir, name), data, { flag: 'wx' }).catch((error: NodeJS.ErrnoException) => {
      if (error.code !== 'EEXIST') throw error;
    });
  }
}

// --- body -------------------------------------------------------------------

function dropTitleLine(body: string, headline: string): string {
  const lines = body.replaceAll('\r\n', '\n').replace(/^\s+/, '').split('\n');
  if (!lines[0]?.startsWith('# ')) return lines.join('\n');
  lines.shift();
  // A headline with a line break spills onto the following lines of the export.
  for (const part of headline.split('\n').slice(1)) if (lines[0]?.trim() === part.trim()) lines.shift();
  return lines.join('\n').replace(/^\s+/, '');
}

export function rewriteBody(body: string, kind: 'post' | 'page'): string {
  let text = body
    .replace(/(!\[[^\]]*\]\([^\s)]+)(?:\s+[\w-]+="[^"]*")+\s*\)/g, '$1)')
    .replace(/%\[\s*([^\]\s]+)\s*\]/g, '[$1]($1)')
    .replace(
      /(\]\(\s*<?|<|^\[[^\]]+\]:\s*)https:\/\/tech\.kingdavidconsulting\.com\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?(?=[#?)>\s]|$)/gm,
      '$1/$2',
    )
    .replace(/kingdavidconsulting\.com\/ai-roadmap(?![\w-])/g, `${new URL(SITE_ORIGIN).host}/ai-strategy-roadmap`);
  // A `<https://…>` autolink that became relative is no longer a link; write it out.
  text = text.replace(/<(\/[a-z0-9-]+(?:[#?][^>\s]*)?)>/g, `[${BLOG_ORIGIN}$1]($1)`);
  return kind === 'page' ? brand(text) : text;
}

const brand = (text: string): string => text.replace(/(?<![\w/.@-])(?:KDCLLC|KDC)(?![\w/-]|\.\w)/g, 'King David Consulting');

/** The blog serves only local images: fetch Hashnode ones; drop favicon decorations and link other remote ones. */
async function localizeImages(run: Run, slug: string, body: string): Promise<string> {
  let text = body.replace(/^!\[[^\]]*\]\((https?:\/\/[^\s)]+\/favicon\?[^\s)]*)\)[ \t]*\n\n?/gm, (_match, url: string) => {
    run.warn(`${slug}: dropped favicon image ${url}`);
    return '';
  });
  const external = /(\[)?!\[([^\]]*)\]\((https?:\/\/(?!cdn\.hashnode\.com\/)[^\s)]+)\)(?:\]\(([^\s)]+)\))?/g;
  text = text.replace(external, (match, open: string | undefined, alt: string, url: string, href: string | undefined) => {
    run.warn(`${slug}: remote image replaced by a link: ${url}`);
    const link = `[${alt || url}](${href ?? url})`;
    return open && !href ? match.replace(/!\[[^\]]*\]\([^)]*\)/, link) : link;
  });
  for (const url of new Set(text.match(/https?:\/\/cdn\.hashnode\.com\/[^\s)"'<>\]]+/g) ?? [])) {
    const local = await image(run, url);
    text = text.replaceAll(new RegExp(`${url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![^\\s)"'<>\\]])`, 'g'), local);
  }
  return text;
}

/** Hashnode exports some images without alt text: name those `Figure N: <title>`, N counting every image in the body. */
function fillAlts(body: string, title: string): string {
  const escaped = title.replace(/[\\[\]]/g, '\\$&');
  let position = 0;
  // Code is matched first so that image syntax inside it is neither counted nor changed.
  return body.replace(/(^```[\s\S]*?^```|`[^`\n]*`)|!\[([^\]]*)\]\(/gm, (match, code: string | undefined, alt: string) => {
    if (code !== undefined) return match;
    position += 1;
    return alt.trim() ? match : `![Figure ${position}: ${escaped}](`;
  });
}

// --- HTML pages -------------------------------------------------------------

const escapeText = (text: string): string => text.replace(/[\\`*_[\]<]/g, '\\$&');

const destination = (url: string): string => url.replace(/\s/g, '%20').replace(/\(/g, '%28').replace(/\)/g, '%29');

const isElement = (node: Node): node is HTMLElement => node.nodeType === NodeType.ELEMENT_NODE;

const tagOf = (node: Node): string => (isElement(node) ? (node.rawTagName ?? '').toLowerCase() : '');

const BLOCKS = /^(?:h[1-6]|p|ul|ol|table|pre|blockquote|hr|div|section|article|main|header|footer|figure|body)$/;

function inline(node: Node): string {
  if (node.nodeType === NodeType.TEXT_NODE) return escapeText(node.text.replace(/\s+/g, ' '));
  if (!isElement(node)) return '';
  const tag = tagOf(node);
  if (['script', 'style', 'nav', 'svg', 'button'].includes(tag)) return '';
  if (tag === 'br') return '\\\n';
  if (tag === 'code') return `\`${node.text}\``;
  if (tag === 'img') return `![${escapeText(node.getAttribute('alt') ?? '')}](${destination(node.getAttribute('src') ?? '')})`;
  const content = node.childNodes.map(inline).join('');
  if (tag === 'a') {
    const href = node.getAttribute('href');
    return href && content.trim() ? `[${content.trim()}](${destination(href)})` : content;
  }
  const mark = tag === 'strong' || tag === 'b' ? '**' : tag === 'em' || tag === 'i' ? '*' : '';
  if (!mark || !content.trim()) return content;
  const [, before = '', inner = '', after = ''] = /^(\s*)([\s\S]*?)(\s*)$/.exec(content) ?? [];
  return `${before}${mark}${inner}${mark}${after}`;
}

const line = (node: Node): string => inline(node).replace(/ {2,}/g, ' ').trim();

function list(node: HTMLElement): string {
  const ordered = tagOf(node) === 'ol';
  return node.childNodes
    .filter((child): child is HTMLElement => tagOf(child) === 'li')
    .map((item, index) => {
      const marker = ordered ? `${index + 1}. ` : '- ';
      const content = blocks(item).join('\n');
      return marker + content.replaceAll('\n', `\n${' '.repeat(marker.length)}`);
    })
    .join('\n');
}

function table(node: HTMLElement): string {
  const rows = node.querySelectorAll('tr').map((row) => row.childNodes.filter(isElement).map((cell) => line(cell).replaceAll('|', '\\|')));
  if (rows.length === 0) return '';
  const format = (cells: string[]) => `| ${cells.join(' | ')} |`;
  const [head = [], ...rest] = rows;
  return [format(head), format(head.map(() => '---')), ...rest.map(format)].join('\n');
}

/** The Markdown blocks of an element's children; runs of inline content become paragraphs. */
function blocks(element: HTMLElement): string[] {
  const out: string[] = [];
  let run = '';
  const flush = () => {
    const text = run.replace(/ {2,}/g, ' ').trim();
    if (text) out.push(text.replace(/^([#>+-]|\d+(?=[.)]))/, (start) => (/\d/.test(start) ? start : `\\${start}`)));
    run = '';
  };
  for (const child of element.childNodes) {
    const tag = tagOf(child);
    if (!isElement(child) || !BLOCKS.test(tag)) {
      run += inline(child);
      continue;
    }
    flush();
    if (/^h[1-6]$/.test(tag)) out.push(`${'#'.repeat(Number(tag[1]))} ${line(child)}`);
    else if (tag === 'hr') out.push('---');
    else if (tag === 'ul' || tag === 'ol') out.push(list(child));
    else if (tag === 'table') out.push(table(child));
    else if (tag === 'pre') out.push(`\`\`\`\n${child.text.replace(/\n+$/, '')}\n\`\`\``);
    else if (tag === 'blockquote') out.push(blocks(child).join('\n\n').replace(/^/gm, '> '));
    else out.push(...blocks(child));
  }
  flush();
  return out.filter(Boolean);
}

export function htmlToMarkdown(element: HTMLElement): string {
  return blocks(element).join('\n\n');
}

// --- entries ----------------------------------------------------------------

async function existing(run: Run, file: string): Promise<Record<string, unknown>> {
  const text = await readFile(path.join(run.contentDir, file), 'utf8').catch(() => null);
  const parsed = text === null ? null : parsePost(text);
  return parsed?.ok ? parsed.data : {};
}

const kept = (value: unknown): string | undefined => (typeof value === 'string' ? value : undefined);

async function save(run: Run, file: string, fm: PostFrontmatter, body: string): Promise<void> {
  const checked = validateFrontmatter(fm);
  if (!checked.ok) {
    const problems = checked.errors.map(({ field, message }) => `${field}: ${message}`);
    if (fm.description.trim().length < 50) problems.push('the description is under 50 characters; edit it by hand in the file');
    throw new Error(problems.join('; '));
  }
  if (run.dryRun) return;
  await writeImages(run, [...(body.match(/\/images\/[0-9a-f]{12}\.\w+/g) ?? []), ...(fm.cover ? [fm.cover] : [])]);
  await mkdir(path.dirname(path.join(run.contentDir, file)), { recursive: true });
  await writeFile(path.join(run.contentDir, file), serializePost(checked.value, body));
}

interface BlogPosting {
  headline?: string;
  description?: string;
  datePublished?: string;
  dateModified?: string;
  keywords?: string | string[];
  image?: string | { url?: string };
  publisher?: { name?: string };
}

function blogPosting(document: HTMLElement): BlogPosting {
  for (const script of document.querySelectorAll('script[type="application/ld+json"]')) {
    const data = JSON.parse(script.rawText) as BlogPosting & { '@type'?: string };
    if (data['@type'] === 'BlogPosting') return data;
  }
  throw new Error('no BlogPosting JSON-LD');
}

async function importPost(run: Run, slug: string, file: string): Promise<void> {
  const relatedServices = POST_SERVICES[slug];
  if (!relatedServices) throw new Error('no relatedServices mapping');
  const markdown = await getText(run, `${run.origin}/${slug}.md`);
  const document = parseHtml(await getText(run, `${run.origin}/${slug}`));
  const data = blogPosting(document);
  const headline = data.headline ?? '';
  const title = collapse(headline);
  const old = await existing(run, file);

  // A description or seoTitle already in the file may be a hand edit, so a re-run keeps it.
  let description = kept(old.description);
  if (description === undefined) {
    const source = collapse(data.description ?? '');
    description = trimDescription(source);
    if (description !== source) run.warn(`${slug}: description trimmed: ${JSON.stringify(description)}`);
  }
  let seoTitle: string | undefined;
  if (title.length > SEO_TITLE_MAX) {
    seoTitle = kept(old.seoTitle);
    if (seoTitle === undefined) {
      seoTitle = seoTitleFor(title, document.querySelector('title')?.text ?? '', data.publisher?.name ?? '');
      run.warn(`${slug}: seoTitle: ${JSON.stringify(seoTitle)}`);
    }
  }

  const keywords = Array.isArray(data.keywords) ? data.keywords : (data.keywords ?? '').split(',');
  const tags = [...new Set(keywords.map((tag) => tag.trim().replace(/^#/, '').toLowerCase()).filter(Boolean))].slice(0, 8);
  const coverUrl = typeof data.image === 'string' ? data.image : data.image?.url;
  const cover = coverUrl ? await image(run, coverUrl) : undefined;
  const body = fillAlts(await localizeImages(run, slug, rewriteBody(dropTitleLine(markdown, headline), 'post')), title);
  const datePublished = (data.datePublished ?? '').slice(0, 10);

  await save(
    run,
    file,
    {
      title,
      seoTitle,
      description,
      slug,
      datePublished,
      dateModified: data.dateModified?.slice(0, 10) || datePublished,
      tags,
      cover,
      coverAlt: cover ? title : undefined,
      relatedServices,
    },
    body,
  );
}

async function importPage(run: Run, slug: string, file: string): Promise<void> {
  const relatedServices = PAGE_SERVICES[slug];
  if (!relatedServices) throw new Error('no relatedServices mapping');
  const url = `${run.origin}/page/${slug}`;
  const exported = await run.get(`${url}.md`);
  const document = parseHtml(await getText(run, url));
  const pageTitle = collapse(document.querySelector('title')?.text ?? '').replace(/\s+-\s+Forward Deployed AI.*$/, '');
  const h1 = collapse(document.querySelector('h1')?.text ?? '');
  const sourceTitle = h1 || pageTitle;
  const title = brand(sourceTitle);

  let markdown: string;
  if (exported.status === 200 && exported.type.includes('text/markdown')) {
    markdown = dropTitleLine(exported.bytes.toString('utf8'), sourceTitle);
  } else {
    const main = document.querySelector('main') ?? document.querySelector('article') ?? document.querySelector('body');
    if (!main) throw new Error('no page content');
    const parts = htmlToMarkdown(main).split('\n\n');
    // The page template prints the title; drop the copies at the top of the extracted text.
    while (parts[0] === `# ${escapeText(sourceTitle)}`) parts.shift();
    markdown = parts.join('\n\n');
  }
  const body = await localizeImages(run, `page ${slug}`, rewriteBody(markdown, 'page'));

  const old = await existing(run, file);
  const meta = document.querySelector('meta[name="description"]')?.getAttribute('content');
  const paragraph = document.querySelector('main p')?.text ?? document.querySelector('p')?.text ?? '';
  const description = kept(old.description) ?? trimDescription(brand(meta || paragraph));
  const datePublished = kept(old.datePublished) ?? run.now().toISOString().slice(0, 10);
  const seoTitle = title.length > SEO_TITLE_MAX ? (kept(old.seoTitle) ?? seoTitleFor(title, '', '')) : undefined;

  await save(
    run,
    file,
    { title, seoTitle, description, slug, datePublished, dateModified: datePublished, tags: [], relatedServices },
    body,
  );
}

type Target = { kind: 'post' | 'page'; slug: string } | { skip: string };

function classify(url: string): Target {
  const pathname = new URL(url).pathname.replace(/\/+$/, '');
  if (pathname === '') return { skip: 'home page (generated by the build)' };
  if (pathname === '/archive') return { skip: 'archive (generated by the build)' };
  if (pathname === '/page/forward-deployed-engineering') return { skip: 'redirected to the main site' };
  const page = /^\/page\/([^/]+)$/.exec(pathname)?.[1];
  if (page && Object.hasOwn(PAGE_SERVICES, page)) return { kind: 'page', slug: page };
  const slug = pathname.slice(1);
  return SLUG_RE.test(slug) ? { kind: 'post', slug } : { skip: 'not a post or a kept page' };
}

export async function runImport(options: ImportOptions = {}): Promise<ImportResult> {
  const log = options.log ?? ((message: string) => console.log(message));
  const result: ImportResult = { written: [], skipped: [], errors: [], warnings: [] };
  const run: Run = {
    origin: (options.origin ?? BLOG_ORIGIN).replace(/\/+$/, ''),
    contentDir: options.contentDir ?? fileURLToPath(new URL('../content', import.meta.url)),
    dryRun: options.dryRun ?? false,
    now: options.now ?? (() => new Date()),
    get: getter(options.fetch ?? fetch),
    warn: (message) => {
      result.warnings.push(message);
      log(`warn: ${message}`);
    },
    images: new Map(),
  };

  const sitemap = await getText(run, `${run.origin}/sitemap.xml`);
  const urls = [...sitemap.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((match) => match[1] ?? '');
  let matched = 0;
  for (const url of urls) {
    const target = classify(url);
    if ('skip' in target) {
      if (options.only === undefined) {
        result.skipped.push({ url, reason: target.skip });
        log(`skip: ${url}: ${target.skip}`);
      }
      continue;
    }
    const { kind, slug } = target;
    if (options.only !== undefined && options.only !== slug) continue;
    matched += 1;
    const file = `${kind}s/${slug}.md`;
    try {
      await (kind === 'post' ? importPost : importPage)(run, slug, file);
      result.written.push(file);
      log(`${run.dryRun ? 'would write' : 'wrote'}: ${file}`);
    } catch (error) {
      const message = `import: ${slug}: ${(error as Error).message}`;
      result.errors.push(message);
      log(message);
    }
  }
  if (matched === 0) {
    result.errors.push(`import: ${options.only ?? run.origin}: nothing to import in the sitemap`);
    log(result.errors.at(-1) ?? '');
  }
  return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values } = parseArgs({
    options: { origin: { type: 'string' }, only: { type: 'string' }, 'dry-run': { type: 'boolean' } },
  });
  runImport({ origin: values.origin, only: values.only, dryRun: values['dry-run'] })
    .then(({ errors }) => {
      process.exitCode = errors.length > 0 ? 1 : 0;
    })
    .catch((error: Error) => {
      console.error(`import: ${error.message}`);
      process.exitCode = 1;
    });
}
