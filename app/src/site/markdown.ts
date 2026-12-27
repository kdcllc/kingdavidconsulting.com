import { parse, type HTMLElement, type Node } from 'node-html-parser';
import { SITE_ORIGIN } from './routes';

type MarkdownMeta = { url: string; title: string; description: string };

const SKIP_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'IFRAME',
  'NOSCRIPT',
  'NAV',
  'FOOTER',
  'FORM',
  'BUTTON',
  'SVG',
  'INPUT',
  'TEXTAREA',
  'SELECT',
  'TEMPLATE',
]);
const BLOCK_TAGS = new Set([
  'DIV',
  'SECTION',
  'ARTICLE',
  'ASIDE',
  'HEADER',
  'MAIN',
  'FIGURE',
  'FIGCAPTION',
  'DETAILS',
  'DL',
  'DT',
  'DD',
  'BLOCKQUOTE',
  'TABLE',
  'TR',
]);

const isElement = (node: Node): node is HTMLElement => node.nodeType === 1;

const toAbsolute = (href: string): string => {
  if (/^(https?:|mailto:|tel:)/i.test(href)) return href;
  if (href.startsWith('#')) return '';
  if (href.startsWith('//')) return `https:${href}`;
  if (href.startsWith('/')) return `${SITE_ORIGIN}${href}`;
  return `${SITE_ORIGIN}/${href}`;
};

const collapse = (text: string): string => text.replace(/\s+/g, ' ');

const inline = (node: Node): string => {
  if (node.nodeType === 3) return collapse(node.text);
  if (!isElement(node)) return '';
  const tag = node.tagName?.toUpperCase() ?? '';
  if (SKIP_TAGS.has(tag)) return '';
  const inner = node.childNodes.map(inline).join('');
  switch (tag) {
    case 'A': {
      const href = toAbsolute(node.getAttribute('href') ?? '');
      const label = inner.trim();
      return href && label ? `[${label}](${href})` : inner;
    }
    case 'STRONG':
    case 'B':
      return inner.trim() ? `**${inner.trim()}**` : '';
    case 'EM':
    case 'I':
      return inner.trim() ? `*${inner.trim()}*` : '';
    case 'CODE':
      return inner.trim() ? `\`${inner.trim()}\`` : '';
    case 'IMG':
      return collapse(node.getAttribute('alt') ?? '').trim();
    case 'BR':
      return '\n';
    default:
      return inner;
  }
};

const renderList = (list: HTMLElement, ordered: boolean): string => {
  let index = 0;
  const items: string[] = [];
  for (const child of list.childNodes) {
    if (!isElement(child) || child.tagName?.toUpperCase() !== 'LI') continue;
    index += 1;
    const body = blocks(child)
      .trim()
      .replace(/\n{2,}/g, '\n')
      .replace(/\n/g, '\n  ');
    if (!body) continue;
    items.push(`${ordered ? `${index}.` : '-'} ${body}`);
  }
  return items.join('\n');
};

/** Renders a sequence of children as markdown blocks separated by blank lines. */
const blocks = (parent: HTMLElement): string => {
  const out: string[] = [];
  let run = '';
  const flush = () => {
    const text = run.replace(/ *\n */g, '\n').trim();
    if (text) out.push(text);
    run = '';
  };
  for (const node of parent.childNodes) {
    if (node.nodeType === 3) {
      run += collapse(node.text);
      continue;
    }
    if (!isElement(node)) continue;
    const tag = node.tagName?.toUpperCase() ?? '';
    if (SKIP_TAGS.has(tag)) continue;
    if (/^H[1-6]$/.test(tag)) {
      flush();
      const text = inline(node).trim();
      if (text) out.push(`${'#'.repeat(Math.min(Number(tag[1]) + 1, 6))} ${text}`);
    } else if (tag === 'P') {
      flush();
      const text = inline(node).trim();
      if (text) out.push(text);
    } else if (tag === 'UL' || tag === 'OL') {
      flush();
      const text = renderList(node, tag === 'OL');
      if (text) out.push(text);
    } else if (tag === 'SUMMARY') {
      flush();
      const text = inline(node).trim();
      if (text) out.push(`#### ${text}`);
    } else if (tag === 'HR') {
      flush();
    } else if (BLOCK_TAGS.has(tag) || tag === 'LI') {
      flush();
      const text = blocks(node).trim();
      if (text) out.push(text);
    } else {
      const piece = inline(node);
      if (piece.startsWith('[') && run.endsWith(')')) run += ' ';
      run += piece;
    }
  }
  flush();
  return out.join('\n\n');
};

/** Converts the rendered page (its `<main>` content) to a markdown document. */
export const htmlToMarkdown = (html: string, meta: MarkdownMeta): string => {
  const root = parse(html);
  const main = root.querySelector('main') ?? root;
  const body = blocks(main)
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return `# ${meta.title}\n\nURL: ${meta.url}\n\n${meta.description}\n\n${body}\n`;
};
