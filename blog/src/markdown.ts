import path from 'node:path';
import rehypeShiki from '@shikijs/rehype';
import rehypeAutolinkHeadings from 'rehype-autolink-headings';
import rehypeSlug from 'rehype-slug';
import rehypeStringify from 'rehype-stringify';
import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import remarkRehype from 'remark-rehype';
import sharp from 'sharp';
import { unified } from 'unified';
import { BLOG_ORIGIN } from '../../api/src/shared/blogPost';
import { BuildError } from './content';

/** The parts of a hast node the plugins here read. */
interface Node {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: Node[];
}

export interface ImageContext {
  /** Directory that `/images/…` references resolve to. */
  imagesDir: string;
  /** The Markdown file, for error messages. */
  file: string;
}

function walk(node: Node, visit: (node: Node) => void): void {
  visit(node);
  for (const child of node.children ?? []) walk(child, visit);
}

/** The dimensions of a `/images/<file>` reference; a missing or non-local image fails the build. */
export async function imageSize(src: string, { imagesDir, file }: ImageContext): Promise<{ width: number; height: number }> {
  const fail = () => new BuildError(`${file}: image: cannot read ${src} (images must be files under /images/)`);
  if (!src.startsWith('/images/')) throw fail();
  let relative: string;
  try {
    relative = decodeURIComponent(src.slice('/images/'.length).split(/[?#]/)[0] ?? '');
  } catch {
    throw fail();
  }
  if (relative.split('/').includes('..')) throw fail();
  try {
    const { autoOrient } = await sharp(path.join(imagesDir, relative)).metadata();
    return { width: autoOrient.width, height: autoOrient.height };
  } catch {
    throw fail();
  }
}

/** The mdast nodes whose children are inline content. */
const INLINE_PARENTS = new Set(['paragraph', 'heading', 'tableCell', 'emphasis', 'strong', 'delete', 'link', 'linkReference']);

/** Turn an inline `<br>` into a Markdown line break; all other raw HTML stays raw and is dropped later. */
function lineBreaks() {
  return (tree: Node): void => {
    walk(tree, (node) => {
      if (!INLINE_PARENTS.has(node.type)) return;
      for (const child of node.children ?? []) {
        if (child.type !== 'html' || !/^<br\s*\/?>$/i.test(child.value ?? '')) continue;
        child.type = 'break';
        delete child.value;
      }
    });
  };
}

/** When the body has an h1, move every heading down one level so the title stays the only h1. */
function demoteHeadings() {
  return (tree: Node): void => {
    const headings: Node[] = [];
    walk(tree, (node) => {
      if (node.type === 'element' && /^h[1-6]$/.test(node.tagName ?? '')) headings.push(node);
    });
    if (!headings.some((node) => node.tagName === 'h1')) return;
    for (const node of headings) node.tagName = `h${Math.min(Number(node.tagName?.slice(1)) + 1, 6)}`;
  };
}

function links() {
  return (tree: Node): void => {
    walk(tree, (node) => {
      const href = node.properties?.href;
      if (node.tagName !== 'a' || typeof href !== 'string') return;
      const url = URL.parse(href, BLOG_ORIGIN);
      if (!url || !['http:', 'https:', 'mailto:'].includes(url.protocol)) delete node.properties?.href;
      else if (url.protocol !== 'mailto:' && url.origin !== BLOG_ORIGIN) node.properties = { ...node.properties, rel: ['noopener'] };
    });
  };
}

function images(context: ImageContext) {
  return async (tree: Node): Promise<void> => {
    const found: Node[] = [];
    walk(tree, (node) => {
      if (node.tagName === 'img') found.push(node);
    });
    for (const node of found) {
      const src = node.properties?.src;
      const size = await imageSize(typeof src === 'string' ? src : '', context);
      node.properties = { ...node.properties, ...size, loading: 'lazy', decoding: 'async' };
    }
  };
}

const textOf = (node: Node): string => (node.type === 'text' ? (node.value ?? '') : (node.children ?? []).map(textOf).join(''));

const isBlank = (node: Node): boolean => node.type === 'text' && !node.value?.trim();

/** A heading or a bold-only caption paragraph right before a table names it. */
function tableLabel(number: number, before: Node | undefined): string {
  const fallback = `Table ${number}`;
  if (/^h[1-6]$/.test(before?.tagName ?? '')) return `${fallback}: ${textOf(before as Node).trim()}`;
  if (before?.tagName !== 'p') return fallback;
  const [only, ...rest] = (before.children ?? []).filter((child) => !isBlank(child));
  return (only?.tagName === 'strong' && rest.length === 0 && textOf(only).trim()) || fallback;
}

/** Wrap each table in a labelled, focusable region, so keyboard users can scroll to hidden columns. */
function scrollableTables() {
  return (tree: Node): void => {
    const previous = new Map<Node, Node>();
    const tables: Node[] = [];
    walk(tree, (node) => {
      if (node.tagName === 'table') tables.push(node);
      const siblings = (node.children ?? []).filter((child) => !isBlank(child));
      siblings.slice(1).forEach((child, i) => previous.set(child, siblings[i] as Node));
    });
    tables.forEach((table, i) => {
      const properties = { className: ['table-scroll'], role: 'region', tabIndex: 0, ariaLabel: tableLabel(i + 1, previous.get(table)) };
      // Turn the table node into the wrapper in place; the spread copies the table before it is overwritten.
      Object.assign(table, { tagName: 'div', properties, children: [{ ...table }] });
    });
  };
}

/** Count the words outside code blocks into `result`. */
function countWords(result: { words: number }) {
  return (tree: Node): void => {
    const text: string[] = [];
    const collect = (node: Node): void => {
      if (node.tagName === 'pre') return;
      if (node.type === 'text') text.push(node.value ?? '');
      node.children?.forEach(collect);
    };
    collect(tree);
    result.words = text.join('').split(/\s+/).filter(Boolean).length;
  };
}

/** Markdown to HTML. Raw HTML in the source is dropped, except that an inline `<br>` breaks the line. */
export async function renderMarkdown(body: string, context: ImageContext): Promise<{ html: string; words: number }> {
  const result = { words: 0 };
  const output = await unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(lineBreaks)
    .use(remarkRehype)
    .use(demoteHeadings)
    .use(rehypeSlug)
    .use(rehypeAutolinkHeadings, { behavior: 'wrap' })
    .use(links)
    .use(images, context)
    .use(countWords, result)
    // One dark theme, so token colours match the dark code background. Languages load on first use.
    .use(rehypeShiki, { theme: 'github-dark', langs: [], lazy: true, defaultLanguage: 'text', fallbackLanguage: 'text' })
    .use(scrollableTables)
    .use(rehypeStringify)
    .process(body);
  return { html: String(output), words: result.words };
}

export function readingMinutes(words: number): number {
  return Math.max(1, Math.ceil(words / 220));
}
