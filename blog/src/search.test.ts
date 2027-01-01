import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createLoader, dateLabel, normalize, queryUrl, search, statusParts, statusText, tokenize } from './searchCore';
import { ARCHIVE_PATH, TOPICS_PATH, type SearchDoc } from './searchDom';
import { searchDoc, searchIndexJson } from './searchIndex';
import { routes, type PostCard } from './site';

const doc = (url: string, fields: Partial<SearchDoc> = {}): SearchDoc => ({
  url,
  title: 'Untitled',
  description: '',
  tags: [],
  headings: [],
  text: '',
  date: '2026-01-01',
  minutes: 1,
  ...fields,
});
const urls = (docs: SearchDoc[], query: string, limit?: number) => search(docs, query, limit).map((hit) => hit.doc.url);

const card: PostCard = {
  slug: 'a-post',
  title: 'A post',
  description: 'About it',
  datePublished: '2026-02-03',
  dateModified: '2026-03-04',
  tags: ['ai', '.net'],
  words: 10,
  minutes: 1,
};

describe('searchIndex', () => {
  const html = [
    '<h2 id="one"><a href="#one">First  heading</a></h2>',
    '<p>Fish &amp; chips &lt;now&gt;</p>',
    '<pre class="shiki"><code><span>secretCode()</span></code></pre>',
    '<script>var hidden = 1;</script><style>.x{}</style><svg><text>drawing</text></svg>',
    '<h3>Second <code>inline</code></h3>\n<h4>Deep</h4>',
    '<pre><h2>not a heading</h2></pre>',
  ].join('\n');

  it('builds a doc from the card and the rendered HTML', () => {
    expect(searchDoc(card, html)).toEqual({
      url: '/a-post',
      title: 'A post',
      description: 'About it',
      tags: ['AI', '.NET'],
      slugs: ['dotnet'],
      headings: ['First heading', 'Second inline'],
      text: 'First heading Fish & chips <now> Second inline Deep',
      date: '2026-02-03',
      minutes: 1,
    });
  });

  it.each(['dotnet', '.net', 'dotnetcore'])('finds a post whose only .NET mention is the tag %s', (tag) => {
    const docs = [searchDoc({ ...card, tags: [tag] }, '<p>Nothing else</p>')];
    for (const query of ['.net', '.NET', 'dotnet']) expect(urls(docs, query), query).toEqual(['/a-post']);
  });

  it('indexes only the slugs a label does not already contain, apart from the displayed tags', () => {
    expect(searchDoc({ ...card, tags: ['ai'] }, '')).not.toHaveProperty('slugs');
    const built = searchDoc({ ...card, tags: ['dotnet', 'dotnetcore'] }, '');
    expect([built.tags, built.slugs]).toEqual([
      ['.NET', '.NET Core'],
      ['dotnet', 'dotnetcore'],
    ]);
    // Label and slug are one field, so a tag is not weighted twice.
    expect(search([doc('/a', { tags: ['Zed'], slugs: ['zed'] })], 'zed')[0]?.score).toBe(6);
  });

  it.each(['agentic ai', 'agentic-ai'])('stores no slug that the label of the tag "%s" already covers', (tag) => {
    const built = searchDoc({ ...card, tags: [tag] }, '');
    expect(built).not.toHaveProperty('slugs');
    expect(urls([built], 'agentic-ai')).toEqual(['/a-post']);
  });

  it('keeps only the cover source and alt', () => {
    const cover = { src: '/images/a.png', alt: 'A', width: 2, height: 1 };
    expect(searchDoc({ ...card, cover }, '').cover).toEqual({ src: '/images/a.png', alt: 'A' });
  });

  it('serializes compactly in the given order', () => {
    const docs = [doc('/b'), doc('/a')];
    expect(searchIndexJson(docs)).toBe(JSON.stringify(docs));
    expect((JSON.parse(searchIndexJson(docs)) as SearchDoc[]).map((d) => d.url)).toEqual(['/b', '/a']);
    expect(searchIndexJson(docs)).not.toContain('\n');
  });
});

describe('normalize and tokenize', () => {
  it('folds case, compatibility forms and diacritics', () => {
    expect(normalize('Café ﬁle')).toBe('cafe file');
    expect(urls([doc('/a', { text: 'a café' })], 'cafe')).toEqual(['/a']);
    expect(urls([doc('/a', { text: 'a cafe' })], 'Café')).toEqual(['/a']);
  });

  it('splits, trims dots, drops short tokens and de-duplicates', () => {
    expect(tokenize('C#, c++ node.js... a 7 x C#')).toEqual(['c#', 'c++', 'node.js', '7']);
    // A leading dot stays on a name; other leading dots, and a lone dot, are stripped.
    expect(tokenize('.NET')).toEqual(['.net']);
    expect(tokenize('.net... ..net . .7 .node.js')).toEqual(['.net', 'net', '7', 'node.js']);
    expect(urls([doc('/a', { title: 'Why .NET' })], '.net')).toEqual(['/a']);
    expect(urls([doc('/a', { title: 'ASP.NET' })], '.net')).toEqual(['/a']);
    expect(urls([doc('/a', { text: 'the internet and network' })], '.net')).toEqual([]);
  });

  it('keeps at most 8 tokens', () => {
    expect(tokenize('t1 t2 t3 t4 t5 t6 t7 t8 t9')).toEqual(['t1', 't2', 't3', 't4', 't5', 't6', 't7', 't8']);
  });
});

describe('search', () => {
  it('returns nothing for an empty token list', () => {
    expect(search([doc('/a', { text: 'a' })], ' a ')).toEqual([]);
  });

  it('requires every token in at least one field', () => {
    const docs = [doc('/both', { title: 'alpha', text: 'beta' }), doc('/one', { title: 'alpha' })];
    expect(urls(docs, 'alpha beta')).toEqual(['/both']);
  });

  it('weights each field and the title word start', () => {
    const score = (fields: Partial<SearchDoc>) => search([doc('/a', fields)], 'zed')[0]?.score;
    expect(score({ title: 'a zed' })).toBe(15);
    expect(score({ title: 'azed' })).toBe(10);
    expect(score({ tags: ['zed'] })).toBe(6);
    expect(score({ headings: ['zed'] })).toBe(4);
    expect(score({ description: 'zed' })).toBe(3);
    expect(score({ text: 'zed' })).toBe(1);
    expect(score({ text: 'zed '.repeat(5) })).toBe(5);
    expect(score({ text: 'zed '.repeat(6) })).toBe(5);
    expect(urls([doc('/body', { text: 'zed zed' }), doc('/title', { title: 'zed' })], 'zed')).toEqual(['/title', '/body']);
  });

  it('breaks ties by newest date, then url, and honors the limit', () => {
    const docs = [doc('/c', { text: 'zed' }), doc('/b', { text: 'zed' }), doc('/new', { text: 'zed', date: '2026-02-01' })];
    expect(urls(docs, 'zed')).toEqual(['/new', '/b', '/c']);
    expect(urls(docs, 'zed', 2)).toEqual(['/new', '/b']);
    expect(
      search(
        Array.from({ length: 60 }, (_, i) => doc(`/${i}`, { text: 'zed' })),
        'zed',
      ),
    ).toHaveLength(50);
  });
});

describe('.net and dotnet', () => {
  const queries = ['.net', '.NET', 'dotnet'];

  it('returns the same hits and scores for both spellings', () => {
    const docs = [
      doc('/body', { text: 'Built on ASP.NET today' }),
      doc('/word', { text: 'the dotnet CLI' }),
      doc('/other', { text: 'the internet and network' }),
    ];
    for (const query of queries) {
      expect(
        search(docs, query).map((hit) => [hit.doc.url, hit.score]),
        query,
      ).toEqual([
        ['/body', 1],
        ['/word', 1],
      ]);
    }
  });

  it.each([
    [{ title: 'Why .NET' }, 15],
    [{ title: 'Why dotnet' }, 15],
    [{ tags: ['.NET'] }, 6],
    [{ headings: ['dotnet'] }, 4],
    [{ description: 'On .NET' }, 3],
    [{ text: '.net dotnet' }, 2],
    [{ text: '.net dotnet '.repeat(3) }, 5],
  ])('scores %o the same for both spellings', (fields, score) => {
    for (const query of queries) expect(search([doc('/a', fields)], query)[0]?.score, query).toBe(score);
  });

  it('highlights the earliest occurrence of either spelling', () => {
    const match = (text: string, query: string) => search([doc('/a', { text })], query)[0]?.snippet?.match;
    expect(match('Use ASP.NET here', 'dotnet')).toBe('.NET');
    expect(match('Use Dotnet here', '.net')).toBe('Dotnet');
    expect(match('.NET then dotnet', 'dotnet')).toBe('.NET');
    expect(match('dotnet then .NET', '.net')).toBe('dotnet');
  });
});

describe('snippet', () => {
  const snippet = (fields: Partial<SearchDoc>, query: string) => search([doc('/a', fields)], query)[0]?.snippet;

  it('cuts both sides at word boundaries with ellipses', () => {
    const words = 'lorem '.repeat(30);
    const found = snippet({ text: `${words}Café ${words}` }, 'cafe');
    expect(found?.match).toBe('Café');
    expect(found?.before).toBe(`…${'lorem '.repeat(13)}`);
    expect(found?.after).toBe(`${' lorem'.repeat(13)}…`);
  });

  it('keeps short text whole and maps decomposed marks back', () => {
    expect(snippet({ text: 'Un cafe\u0301 noir' }, 'cafe')).toEqual({ before: 'Un ', match: 'cafe\u0301', after: ' noir' });
  });

  it('uses the earliest token, falls back to the description, else null', () => {
    expect(snippet({ text: 'beta then alpha' }, 'alpha beta')?.match).toBe('beta');
    expect(snippet({ description: 'On Zed', tags: ['zed'] }, 'zed')).toEqual({ before: 'On ', match: 'Zed', after: '' });
    expect(snippet({ tags: ['zed'] }, 'zed')).toBeNull();
  });
});

describe('page helpers', () => {
  it('words every status', () => {
    expect(statusText({ kind: 'idle' })).toBe('Type to search all posts.');
    expect(statusText({ kind: 'loading' })).toBe('Loading the search index…');
    expect(statusText({ kind: 'error' })).toBe(
      'Search is unavailable right now. Press Search to try again, or browse Topics or the Archive.',
    );
    expect(statusText({ kind: 'error', retry: false })).toBe(
      'Search is unavailable right now. Reload the page to try again, or browse Topics or the Archive.',
    );
    expect(statusText({ kind: 'done', query: 'x', count: 1 })).toBe('1 result for “x”');
    expect(statusText({ kind: 'done', query: 'x', count: 2 })).toBe('2 results for “x”');
    expect(statusText({ kind: 'done', query: 'x', count: 0 })).toBe(
      'No posts match “x”. Try fewer words, or browse Topics or the Archive.',
    );
  });

  it('links Topics and Archive to the site routes', () => {
    expect([TOPICS_PATH, ARCHIVE_PATH]).toEqual([routes.tags, routes.archive]);
    for (const state of [{ kind: 'error' }, { kind: 'error', retry: false }, { kind: 'done', query: 'Topics', count: 0 }] as const) {
      expect(statusParts(state).filter((part) => typeof part !== 'string')).toEqual([
        { href: routes.tags, text: 'Topics' },
        { href: routes.archive, text: 'Archive' },
      ]);
    }
  });

  it('builds the query URL and date label', () => {
    expect(queryUrl('/search', '', 'q', 'a b')).toBe('/search?q=a+b');
    expect(queryUrl('/search', '?q=a', 'q', '')).toBe('/search');
    expect(dateLabel('2026-02-03')).toBe('Feb 3, 2026');
    expect(dateLabel('soon')).toBe('soon');
  });

  it('does not spend the retry on a failed prefetch', async () => {
    const fetchDocs = vi.fn<() => Promise<SearchDoc[]>>().mockRejectedValue(new Error('down'));
    const loader = createLoader(fetchDocs);
    loader.prefetch();
    await Promise.resolve();
    await new Promise((resolve) => setTimeout(resolve));
    loader.prefetch();
    expect(fetchDocs).toHaveBeenCalledTimes(1);
    for (const [calls, retry] of [
      [2, true],
      [3, false],
      [3, false],
    ] as const) {
      await expect(loader.load()).rejects.toThrow('down');
      expect(fetchDocs).toHaveBeenCalledTimes(calls);
      expect(loader.canRetry()).toBe(retry);
    }
  });

  it('loads once and retries a failure only once', async () => {
    const fetchDocs = vi.fn<() => Promise<SearchDoc[]>>().mockRejectedValue(new Error('down'));
    const loader = createLoader(fetchDocs);
    await expect(loader.load()).rejects.toThrow('down');
    loader.prefetch();
    expect(fetchDocs).toHaveBeenCalledTimes(1);
    await expect(loader.load()).rejects.toThrow('down');
    await expect(loader.load()).rejects.toThrow('down');
    expect(fetchDocs).toHaveBeenCalledTimes(2);
    expect(loader.isLoaded()).toBe(false);
  });
});

/** Just enough of an element for search.ts. */
class FakeElement {
  private text = '';
  get textContent(): string {
    return this.text + this.children.map((child) => child.textContent).join('');
  }
  set textContent(text: string) {
    this.text = text;
    this.children = [];
  }
  className = '';
  value = '';
  href = '';
  dateTime = '';
  children: FakeElement[] = [];
  listeners: Record<string, (event: { preventDefault(): void }) => void> = {};
  constructor(readonly tag = '') {}
  append(...nodes: FakeElement[]) {
    this.children.push(...nodes);
  }
  replaceChildren(...nodes: FakeElement[]) {
    this.text = '';
    this.children = nodes;
  }
  addEventListener(type: string, listener: (event: { preventDefault(): void }) => void) {
    this.listeners[type] = listener;
  }
}

describe('search page script', () => {
  const ids = ['search-form', 'search-q', 'search-status', 'search-results'];
  let page: Record<string, FakeElement>;
  const replaceState = vi.fn();
  const fetchMock = vi.fn();

  async function load(query = '', present = ids) {
    vi.resetModules();
    page = Object.fromEntries(present.map((id) => [id, new FakeElement()]));
    vi.stubGlobal('document', {
      getElementById: (id: string) => page[id] ?? null,
      createElement: (tag: string) => new FakeElement(tag),
      createTextNode: (text: string) => Object.assign(new FakeElement('#text'), { textContent: text }),
    });
    vi.stubGlobal('location', { pathname: '/search', search: query });
    vi.stubGlobal('history', { replaceState });
    vi.stubGlobal('fetch', fetchMock);
    await import('./search');
  }
  const type = async (value: string) => {
    page['search-q']!.value = value;
    page['search-q']!.listeners.input!({ preventDefault: () => undefined });
    await vi.advanceTimersByTimeAsync(150);
  };
  const status = () => page['search-status']!.textContent;

  beforeEach(() => {
    vi.useFakeTimers();
    replaceState.mockReset();
    fetchMock.mockReset();
    fetchMock.mockResolvedValue({ ok: true, json: () => Promise.resolve([doc('/a', { title: 'Zed', text: 'a zed b', tags: ['AI'] })]) });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('does nothing when an element is missing', async () => {
    await load('?q=zed', ids.slice(1));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('runs the query from the URL and renders the hit', async () => {
    await load('?q=zed');
    await vi.advanceTimersByTimeAsync(0);
    expect(page['search-q']!.value).toBe('zed');
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith('/search-index.json', { credentials: 'same-origin' });
    expect(status()).toBe('1 result for “zed”');
    const [hit] = page['search-results']!.children;
    const [link, meta, excerpt] = hit!.children;
    expect([hit!.tag, hit!.className, link!.href, link!.textContent]).toEqual(['li', 'search-hit', '/a', 'Zed']);
    expect(meta!.children.map((node) => [node.tag, node.textContent, node.dateTime])).toEqual([
      ['time', 'Jan 1, 2026', '2026-01-01'],
      ['span', 'AI', ''],
    ]);
    expect(excerpt!.children.map((node) => [node.tag, node.textContent])).toEqual([
      ['#text', 'a '],
      ['mark', 'zed'],
      ['#text', ' b'],
    ]);
  });

  it('shows only the first 3 tags of a hit', async () => {
    const tags = ['t1', 't2', 't3', 't4', 't5'];
    fetchMock.mockResolvedValue({ ok: true, json: () => Promise.resolve([doc('/a', { title: 'Zed', tags })]) });
    await load('?q=zed');
    await vi.advanceTimersByTimeAsync(0);
    const [, meta] = page['search-results']!.children[0]!.children;
    expect(meta!.children.filter((node) => node.className === 'search-tag').map((node) => node.textContent)).toEqual(['t1', 't2', 't3']);
  });

  it('debounces input, fetches once, and handles submit and clearing', async () => {
    await load();
    page['search-q']!.listeners.focus!({ preventDefault: () => undefined });
    await type('zed');
    expect(replaceState).toHaveBeenLastCalledWith(null, '', '/search?q=zed');
    const preventDefault = vi.fn();
    page['search-form']!.listeners.submit!({ preventDefault });
    expect(preventDefault).toHaveBeenCalledOnce();
    await type('');
    expect(replaceState).toHaveBeenLastCalledWith(null, '', '/search');
    expect(status()).toBe('Type to search all posts.');
    expect(page['search-results']!.children).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('reports a failed fetch and retries on later input', async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 500 });
    await load();
    await type('zed');
    expect(status()).toContain('Search is unavailable');
    await type('ze');
    expect(status()).toBe('1 result for “ze”');
  });

  it.each([
    ['no results', 'No posts match “<b>Topics</b>”. Try fewer words, or browse Topics or the Archive.'],
    ['error', 'Search is unavailable right now. Press Search to try again, or browse Topics or the Archive.'],
  ])('renders two links in the %s status, with the query as text', async (kind, message) => {
    if (kind === 'error') fetchMock.mockResolvedValue({ ok: false, status: 500 });
    await load();
    await type('<b>Topics</b>');
    expect(status()).toBe(message);
    const elements = page['search-status']!.children.filter((node) => node.tag !== '#text');
    expect(elements.map((node) => [node.tag, node.href, node.textContent])).toEqual([
      ['a', '/tags', 'Topics'],
      ['a', '/archive', 'Archive'],
    ]);
  });

  const failingPrefetch = async () => {
    let fail!: (error: Error) => void;
    fetchMock.mockReturnValueOnce(new Promise((_, reject) => (fail = reject)));
    await load();
    page['search-q']!.listeners.focus!({ preventDefault: () => undefined });
    // The search joins the prefetch while it is still in flight.
    await type('zed');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    fail(new Error('down'));
    await vi.advanceTimersByTimeAsync(0);
  };

  it('fetches again for a search that joined a failing prefetch', async () => {
    await failingPrefetch();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(status()).toBe('1 result for “zed”');
  });

  it('stops at 3 fetches when a joined prefetch and every retry fail', async () => {
    fetchMock.mockRejectedValue(new Error('down'));
    await failingPrefetch();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(status()).toContain('Press Search to try again');
    await type('ze');
    await type('z');
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(status()).toContain('Reload the page to try again');
  });

  const unsafe = [
    'javascript:alert(1)',
    'https://evil.example',
    '//evil.example',
    '/\\evil.example',
    '/\t/evil.example',
    'relative',
    '',
    ['/a'],
  ];

  it.each(unsafe)('renders a hit with the url %j as text', async (url) => {
    fetchMock.mockResolvedValue({ ok: true, json: () => Promise.resolve([{ ...doc('/a', { title: 'Zed' }), url }]) });
    await load('?q=zed');
    await vi.advanceTimersByTimeAsync(0);
    const [title] = page['search-results']!.children[0]!.children;
    expect([title!.tag, title!.textContent, title!.href]).toEqual(['#text', 'Zed', '']);
  });

  it.each(unsafe)('renders a status link to %j as text', async (href) => {
    vi.doMock('./searchCore', async (original) => ({
      ...(await original<object>()),
      statusParts: () => [{ href, text: 'Topics' }],
    }));
    try {
      await load('?q=zed');
      await vi.advanceTimersByTimeAsync(0);
      expect(page['search-status']!.children.map((node) => [node.tag, node.textContent, node.href])).toEqual([['#text', 'Topics', '']]);
    } finally {
      vi.doUnmock('./searchCore');
    }
  });

  it('never writes markup as HTML', () => {
    const source = readFileSync(new URL('./search.ts', import.meta.url), 'utf8');
    for (const banned of ['innerHTML', 'insertAdjacentHTML', 'outerHTML', 'eval(', 'new Function']) expect(source).not.toContain(banned);
  });
});
