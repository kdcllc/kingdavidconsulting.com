// The blog's navigation model: pure functions over post cards, with no I/O.

import { BLOG_ORIGIN } from '../../api/src/shared/blogPost';
import { BuildError, type Entry } from './content';
import { readingMinutes } from './markdown';
import { SEARCH_PATH } from './searchDom';

export const POSTS_PER_PAGE = 12;
export const TOP_TAGS = 8;

export interface Cover {
  src: string;
  alt: string;
  width: number;
  height: number;
}

export interface PostCard {
  slug: string;
  title: string;
  description: string;
  datePublished: string;
  dateModified: string;
  tags: string[];
  cover?: Cover;
  words: number;
  minutes: number;
}

export function postCard({ fm }: Entry, words: number, cover?: Cover): PostCard {
  const { slug, title, description, datePublished, dateModified = datePublished, tags } = fm;
  return {
    slug,
    title,
    description,
    datePublished,
    dateModified,
    tags,
    ...(cover ? { cover } : {}),
    words,
    minutes: readingMinutes(words),
  };
}

const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

export function tagSlug(tag: string): string {
  const lower = tag.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
  // `.net` and `dotnet` are one topic, so they share a tag page.
  const plain = lower === '.net' ? 'dotnet' : lower;
  // `c#` and `c++` must not both slug to `c`; a tag of symbols only still has no slug.
  const named = /[a-z0-9]/.test(plain) ? plain.replaceAll('#', 'sharp').replaceAll('+', 'plus') : plain;
  return named.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/** Words whose display form is not just a capital first letter. */
const ACRONYMS = new Map([
  ['ai', 'AI'],
  ['api', 'API'],
  ['mcp', 'MCP'],
  ['sec', 'SEC'],
  ['llm', 'LLM'],
  ['ui', 'UI'],
  ['cli', 'CLI'],
  ['sdk', 'SDK'],
  ['edgar', 'EDGAR'],
  ['.net', '.NET'],
  ['openai', 'OpenAI'],
  ['ravendb', 'RavenDB'],
  ['palm', 'PaLM'],
  ['azd', 'azd'],
  ['sec.gov', 'SEC.gov'],
  ['node.js', 'Node.js'],
  ['dotnet', '.NET'],
  ['dotnetcore', '.NET Core'],
  ['csharp', 'C#'],
  ['c#', 'C#'],
  ['c++', 'C++'],
]);

export function tagLabel(tag: string): string {
  // The capturing group keeps the separators in the result.
  return tag
    .split(/([ -])/)
    .map((word) => ACRONYMS.get(word.toLowerCase()) ?? word.charAt(0).toUpperCase() + word.slice(1))
    .join('');
}

export interface Tag {
  slug: string;
  label: string;
  cards: PostCard[];
}

export interface TagSummary {
  slug: string;
  label: string;
  count: number;
}

export function collectTags(cards: PostCard[]): Tag[] {
  const groups = new Map<string, { cards: Set<PostCard>; spellings: Map<string, number> }>();
  for (const card of cards) {
    for (const raw of new Set(card.tags)) {
      const slug = tagSlug(raw);
      if (!slug) throw new BuildError(`tags: "${raw}" has no URL-safe characters`);
      const group = groups.get(slug) ?? { cards: new Set<PostCard>(), spellings: new Map<string, number>() };
      groups.set(slug, group);
      group.cards.add(card);
      group.spellings.set(raw, (group.spellings.get(raw) ?? 0) + 1);
    }
  }
  return [...groups]
    .map(([slug, group]) => {
      const ranked = [...group.spellings].sort(([a, countA], [b, countB]) => countB - countA || compare(a, b));
      return { slug, label: tagLabel(ranked[0]?.[0] ?? slug), cards: [...group.cards] };
    })
    .sort((a, b) => b.cards.length - a.cards.length || compare(a.label, b.label));
}

export function summarize({ slug, label, cards }: Tag): TagSummary {
  return { slug, label, count: cards.length };
}

export function paginate<T>(items: T[], size = POSTS_PER_PAGE): T[][] {
  if (!Number.isInteger(size) || size < 1) throw new RangeError(`page size must be an integer of at least 1, got ${size}`);
  const pages: T[][] = [];
  for (let start = 0; start < items.length; start += size) pages.push(items.slice(start, start + size));
  return pages.length > 0 ? pages : [[]];
}

export interface ListingView {
  cards: PostCard[];
  page: number;
  pages: number;
  /** `/` or `/tag/<slug>`. */
  basePath: string;
}

export const routes = {
  listing: (basePath: string, page: number): string => {
    if (!Number.isInteger(page) || page < 1) throw new RangeError(`page must be an integer of at least 1, got ${page}`);
    return page === 1 ? basePath : `${basePath === '/' ? '' : basePath}/page/${page}`;
  },
  post: (slug: string): string => `/${slug}`,
  tag: (slug: string): string => `/tag/${slug}`,
  tags: '/tags',
  archive: '/archive',
  search: SEARCH_PATH,
  staticPage: (slug: string): string => `/page/${slug}`,
};

/** The output file, relative to the output root, that serves a URL path. */
export function outFile(urlPath: string): string {
  if (!urlPath.startsWith('/') || urlPath.includes('..') || urlPath.includes('//')) {
    throw new RangeError(`not a safe URL path: ${urlPath}`);
  }
  return urlPath === '/' ? 'index.html' : `${urlPath.slice(1).replace(/\/$/, '')}/index.html`;
}

export function absolute(urlPath: string): string {
  return `${BLOG_ORIGIN}${urlPath}`;
}

export interface YearGroup {
  year: string;
  cards: PostCard[];
}

export function yearGroups(cards: PostCard[]): YearGroup[] {
  const years = new Map<string, PostCard[]>();
  for (const card of cards) {
    const year = card.datePublished.slice(0, 4);
    const group = years.get(year) ?? [];
    years.set(year, group);
    group.push(card);
  }
  return [...years].sort(([a], [b]) => compare(b, a)).map(([year, group]) => ({ year, cards: group }));
}

export interface Adjacent {
  newer?: PostCard;
  older?: PostCard;
}

/** The neighbours of a post in a newest-first list. */
export function adjacent(cards: PostCard[], slug: string): Adjacent {
  const index = cards.findIndex((card) => card.slug === slug);
  if (index < 0) return {};
  const newer = cards[index - 1];
  const older = cards[index + 1];
  return { ...(newer ? { newer } : {}), ...(older ? { older } : {}) };
}

export function relatedPosts(cards: PostCard[], slug: string, limit = 3): PostCard[] {
  const post = cards.find((card) => card.slug === slug);
  if (!post) return [];
  const own = new Set(post.tags.map(tagSlug).filter(Boolean));
  return cards
    .filter((card) => card.slug !== slug)
    .map((card) => ({ card, shared: new Set(card.tags.map(tagSlug).filter((tag) => own.has(tag))).size }))
    .filter(({ shared }) => shared > 0)
    .sort((a, b) => b.shared - a.shared || compare(b.card.datePublished, a.card.datePublished) || compare(a.card.slug, b.card.slug))
    .slice(0, limit)
    .map(({ card }) => card);
}

export interface PostNav {
  cover?: Cover;
  newer?: PostCard;
  older?: PostCard;
  related: PostCard[];
  /** The post's own tags in frontmatter order, one per slug, with site-wide counts. */
  tags: TagSummary[];
}

/** Cut at the last space that leaves room for the ellipsis within `max` characters. */
function truncate(text: string, max: number): string {
  const space = text.lastIndexOf(' ', max - 1);
  return `${text.slice(0, space > 0 ? space : max - 1).trimEnd()}…`;
}

export function fitTitle(label: string, suffix: string, max = 65): string {
  const full = `${label} | ${suffix}`;
  if (full.length <= max) return full;
  return label.length <= max ? label : truncate(label, max);
}

export function fitDescription(text: string, min = 50, max = 160): string {
  const collapsed = text.replace(/\s+/g, ' ').trim();
  if (collapsed.length < min) throw new RangeError(`description is shorter than ${min} characters: "${collapsed}"`);
  return collapsed.length <= max ? collapsed : truncate(collapsed, max);
}

const DATE_FORMAT = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });

export function formatDate(date: string): string {
  const parsed = new Date(`${date}T00:00:00Z`);
  // The round trip rejects other layouts and days such as 2026-02-30 that would roll over.
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    throw new RangeError(`invalid date: ${date}`);
  }
  return DATE_FORMAT.format(parsed);
}

export const RESERVED_SLUGS: readonly string[] = [
  'page',
  'tag',
  'tags',
  'archive',
  'search',
  'images',
  'og',
  'rss',
  'sitemap',
  'robots',
  'llms',
  '404',
  'search-index',
];

export function assertRoutes(posts: { slug: string }[], pages: { slug: string }[]): void {
  for (const { slug } of posts) {
    if (RESERVED_SLUGS.includes(slug)) throw new BuildError(`slug: "${slug}" is reserved for a generated page`);
  }
  for (const { slug } of pages) {
    if (/^\d+$/.test(slug)) throw new BuildError(`slug: "${slug}" would clash with /page/<n> pagination`);
  }
}
