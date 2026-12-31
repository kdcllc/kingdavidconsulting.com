import { describe, expect, it } from 'vitest';
import { BuildError, type Entry } from './content';
import { SEARCH_IDS, SEARCH_INDEX_PATH, SEARCH_PARAM, SEARCH_PATH, SEARCH_SCRIPT_PATH, type SearchDoc } from './searchDom';
import {
  absolute,
  adjacent,
  type Adjacent,
  assertRoutes,
  collectTags,
  type Cover,
  fitDescription,
  fitTitle,
  formatDate,
  type ListingView,
  outFile,
  paginate,
  type PostCard,
  postCard,
  type PostNav,
  POSTS_PER_PAGE,
  relatedPosts,
  RESERVED_SLUGS,
  routes,
  summarize,
  type Tag,
  tagLabel,
  tagSlug,
  type TagSummary,
  TOP_TAGS,
  type YearGroup,
  yearGroups,
} from './site';

const card = (slug: string, tags: string[] = [], datePublished = '2026-01-01'): PostCard => ({
  slug,
  title: slug,
  description: slug,
  datePublished,
  dateModified: datePublished,
  tags,
  words: 1,
  minutes: 1,
});

const slugs = (cards: PostCard[]) => cards.map((c) => c.slug);

const cover: Cover = { src: '/images/a.webp', alt: 'A', width: 10, height: 5 };

describe('searchDom', () => {
  it('exposes the asset paths, DOM ids and query parameter', () => {
    expect([SEARCH_PATH, SEARCH_INDEX_PATH, SEARCH_SCRIPT_PATH]).toEqual(['/search', '/search-index.json', '/search.js']);
    expect(SEARCH_IDS).toEqual({ form: 'search-form', input: 'search-q', status: 'search-status', results: 'search-results' });
    expect(SEARCH_PARAM).toBe('q');
  });

  it('types a search document', () => {
    const doc: SearchDoc = {
      url: '/a',
      title: 'A',
      description: 'B',
      tags: ['AI'],
      headings: ['H'],
      text: 'T',
      date: '2026-01-01',
      minutes: 1,
      cover: { src: cover.src, alt: cover.alt },
    };
    expect(doc.url).toBe('/a');
  });
});

describe('postCard', () => {
  const entry: Entry = {
    file: 'a.md',
    body: '',
    fm: { title: 'A', description: 'D', slug: 'a', datePublished: '2026-02-03', tags: ['AI', 'ai'], relatedServices: [] },
  };

  it('copies frontmatter, defaults dateModified and computes reading minutes', () => {
    expect(postCard(entry, 441, cover)).toEqual({
      slug: 'a',
      title: 'A',
      description: 'D',
      datePublished: '2026-02-03',
      dateModified: '2026-02-03',
      tags: ['AI', 'ai'],
      cover,
      words: 441,
      minutes: 3,
    });
  });

  it('keeps an explicit dateModified and omits a missing cover', () => {
    const made = postCard({ ...entry, fm: { ...entry.fm, dateModified: '2026-03-01' } }, 1);
    expect(made.dateModified).toBe('2026-03-01');
    expect(made).not.toHaveProperty('cover');
  });
});

describe('tags', () => {
  it.each([
    ['generative ai', 'generative-ai'],
    ['.net', 'dotnet'],
    ['.NET', 'dotnet'],
    ['dotnet', 'dotnet'],
    ['asp.net', 'asp-net'],
    ['microsoft-azure', 'microsoft-azure'],
    ['sec.gov', 'sec-gov'],
    ['Café  Ünïcode!', 'cafe-unicode'],
    ['###', ''],
    ['c#', 'csharp'],
    ['C++', 'cplusplus'],
    ['f#', 'fsharp'],
  ])('slugs %s', (tag, slug) => {
    expect(tagSlug(tag)).toBe(slug);
  });

  it.each([
    ['agentic ai development', 'Agentic AI Development'],
    ['claude-code', 'Claude-Code'],
    ['api mcp sec llm ui cli sdk edgar', 'API MCP SEC LLM UI CLI SDK EDGAR'],
    ['.net net', '.NET Net'],
    ['openai ravendb palm azd', 'OpenAI RavenDB PaLM azd'],
    ['sec.gov node.js', 'SEC.gov Node.js'],
    ['iOS constructor', 'IOS Constructor'],
    ['dotnet', '.NET'],
    ['dotnetcore', '.NET Core'],
    ['csharp c#', 'C# C#'],
    ['c++', 'C++'],
  ])('labels %s', (tag, label) => {
    expect(tagLabel(tag)).toBe(label);
  });

  it('merges equal slugs, keeps card order and picks the most frequent spelling', () => {
    const cards = [card('a', ['Open-AI', 'open ai']), card('b', ['open ai']), card('c', ['zeta', 'beta'])];
    const tags: Tag[] = collectTags(cards);
    expect(tags.map((t) => [t.slug, t.label, slugs(t.cards)])).toEqual([
      ['open-ai', 'Open AI', ['a', 'b']],
      ['beta', 'Beta', ['c']],
      ['zeta', 'Zeta', ['c']],
    ]);
  });

  it('breaks spelling ties by the lexically smallest raw spelling', () => {
    expect(collectTags([card('a', ['open ai']), card('b', ['open-ai'])])[0]?.label).toBe('Open AI');
    expect(collectTags([card('a', ['open-ai']), card('b', ['open ai'])])[0]?.label).toBe('Open AI');
  });

  it('rejects a tag without URL-safe characters', () => {
    const run = () => collectTags([card('a', ['###'])]);
    expect(run).toThrow(BuildError);
    expect(run).toThrow('tags: "###" has no URL-safe characters');
  });

  it('summarizes a tag', () => {
    const summary: TagSummary = summarize({ slug: 'ai', label: 'AI', cards: [card('a'), card('b')] });
    expect(summary).toEqual({ slug: 'ai', label: 'AI', count: 2 });
  });
});

describe('paginate', () => {
  it('uses the page constants', () => {
    expect(POSTS_PER_PAGE).toBe(12);
    expect(TOP_TAGS).toBe(8);
    const items = Array.from({ length: 13 }, (_, i) => i);
    expect(paginate(items).map((p) => p.length)).toEqual([12, 1]);
    expect(paginate(items.slice(0, 12))).toHaveLength(1);
  });

  it('splits by size and always returns a page', () => {
    expect(paginate([1, 2, 3], 2)).toEqual([[1, 2], [3]]);
    expect(paginate([1, 2], 1)).toEqual([[1], [2]]);
    expect(paginate([])).toEqual([[]]);
  });

  it.each([0, Number.NaN, 2.5])('rejects the size %s', (size) => {
    expect(() => paginate([1], size)).toThrow(RangeError);
  });
});

describe('paths', () => {
  it('builds routes', () => {
    const view: ListingView = { cards: [], page: 2, pages: 3, basePath: routes.tag('ai') };
    expect(routes.listing(view.basePath, view.page)).toBe('/tag/ai/page/2');
    expect(routes.listing('/tag/ai', 1)).toBe('/tag/ai');
    expect(routes.listing('/', 1)).toBe('/');
    expect(routes.listing('/', 2)).toBe('/page/2');
    expect([routes.post('a'), routes.tags, routes.archive, routes.search, routes.staticPage('about')]).toEqual([
      '/a',
      '/tags',
      '/archive',
      '/search',
      '/page/about',
    ]);
  });

  it.each([0, -1, 1.5, Number.NaN])('rejects the listing page %s', (page) => {
    expect(() => routes.listing('/', page)).toThrow(RangeError);
  });

  it('maps URL paths to output files', () => {
    expect(outFile('/a/')).toBe('a/index.html');
    expect(outFile('/')).toBe('index.html');
    expect(outFile('/a/b')).toBe('a/b/index.html');
  });

  it.each(['a/b', '/../a', '/a//b', '//a'])('rejects the output path %s', (path) => {
    expect(() => outFile(path)).toThrow(RangeError);
  });

  it('makes absolute URLs', () => {
    expect(absolute('/')).toBe('https://tech.kingdavidconsulting.com/');
    expect(absolute('/a')).toBe('https://tech.kingdavidconsulting.com/a');
  });
});

describe('ordering', () => {
  const cards = [card('c', [], '2026-05-01'), card('b', [], '2026-01-01'), card('a', [], '2025-12-31')];

  it('groups by year, newest first', () => {
    const groups: YearGroup[] = yearGroups([cards[2]!, cards[0]!, cards[1]!]);
    expect(groups.map((g) => [g.year, slugs(g.cards)])).toEqual([
      ['2026', ['c', 'b']],
      ['2025', ['a']],
    ]);
  });

  it('finds adjacent posts', () => {
    const middle: Adjacent = adjacent(cards, 'b');
    expect(middle).toEqual({ newer: cards[0], older: cards[2] });
    expect(adjacent(cards, 'c')).toStrictEqual({ older: cards[1] });
    expect(adjacent(cards, 'a')).toStrictEqual({ newer: cards[1] });
    expect(adjacent(cards, 'nope')).toStrictEqual({});
  });
});

describe('relatedPosts', () => {
  const cards = [
    card('self', ['ai', 'azure'], '2026-09-01'),
    card('one-old', ['AI'], '2026-01-01'),
    card('one-new-b', ['ai'], '2026-03-01'),
    card('one-new-a', ['azure'], '2026-03-01'),
    card('two', ['ai', 'azure'], '2025-01-01'),
    card('none', ['other'], '2026-08-01'),
  ];

  it('ranks by shared tags, then date, then slug', () => {
    expect(slugs(relatedPosts(cards, 'self'))).toEqual(['two', 'one-new-a', 'one-new-b']);
    expect(slugs(relatedPosts(cards, 'self', 10))).toEqual(['two', 'one-new-a', 'one-new-b', 'one-old']);
  });

  it('returns nothing for an unknown slug', () => {
    expect(relatedPosts(cards, 'nope')).toEqual([]);
  });

  it('fits in the post navigation model', () => {
    const nav: PostNav = { cover, related: relatedPosts(cards, 'self', 1), tags: [], ...adjacent(cards, 'self') };
    expect(slugs(nav.related)).toEqual(['two']);
  });
});

describe('fitTitle', () => {
  it('adds the suffix when it fits exactly', () => {
    expect(fitTitle('abc', 'de', 8)).toBe('abc | de');
  });

  it('drops the suffix, then cuts at a word', () => {
    expect(fitTitle('abc', 'de', 7)).toBe('abc');
    expect(fitTitle('abcdefg', 'de', 7)).toBe('abcdefg');
    expect(fitTitle('abc def ghi', 'x', 8)).toBe('abc def…');
    expect(fitTitle('abc defg', 'x', 7)).toBe('abc…');
    expect(fitTitle('abcdefghij', 'x', 5)).toBe('abcd…');
  });

  it('defaults to 65 characters', () => {
    expect(fitTitle('a'.repeat(61), 'b')).toHaveLength(65);
    expect(fitTitle('a'.repeat(62), 'b')).toBe('a'.repeat(62));
  });
});

describe('fitDescription', () => {
  it('collapses whitespace and keeps text within bounds', () => {
    expect(fitDescription('  ab \n\t cd ', 5, 5)).toBe('ab cd');
    expect(fitDescription('a'.repeat(160))).toBe('a'.repeat(160));
    expect(fitDescription('a'.repeat(50))).toBe('a'.repeat(50));
  });

  it('cuts long text at a word', () => {
    expect(fitDescription('abc def ghi', 1, 8)).toBe('abc def…');
    expect(fitDescription(`${'word '.repeat(40)}`)).toBe(`${'word '.repeat(32).trimEnd()}…`);
  });

  it('rejects short text, naming it', () => {
    expect(() => fitDescription('a'.repeat(49))).toThrow(RangeError);
    expect(() => fitDescription('too short')).toThrow('too short');
  });
});

describe('formatDate', () => {
  it('formats in UTC', () => {
    expect(formatDate('2026-12-25')).toBe('Dec 25, 2026');
    expect(formatDate('2026-01-01')).toBe('Jan 1, 2026');
  });

  it.each(['2026-02-30', '2026-13-01', '12/25/2026', ''])('rejects %s', (date) => {
    expect(() => formatDate(date)).toThrow(RangeError);
  });
});

describe('assertRoutes', () => {
  it('lists the reserved slugs', () => {
    expect(RESERVED_SLUGS).toEqual([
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
    ]);
  });

  it('accepts free slugs', () => {
    expect(() => assertRoutes([{ slug: '2026' }], [{ slug: 'about' }, { slug: 'v2' }])).not.toThrow();
  });

  it('rejects a reserved post slug', () => {
    const run = () => assertRoutes([{ slug: 'tags' }], []);
    expect(run).toThrow(BuildError);
    expect(run).toThrow('slug: "tags" is reserved for a generated page');
  });

  it('rejects a numeric page slug', () => {
    const run = () => assertRoutes([], [{ slug: '2' }]);
    expect(run).toThrow(BuildError);
    expect(run).toThrow('slug: "2" would clash with /page/<n> pagination');
  });
});
