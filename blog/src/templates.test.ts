import { readFileSync } from 'node:fs';
import { parse } from 'node-html-parser';
import { describe, expect, it } from 'vitest';
import { BLOG_ORIGIN } from '../../api/src/shared/blogPost';
import type { Entry } from './content';
import { absolute, type ListingView, type PostCard, type PostNav, type TagSummary, TOP_TAGS } from './site';
import {
  archivePage,
  HOME_DESCRIPTION,
  homePage,
  notFoundPage,
  postPage,
  searchPage,
  staticPage,
  tagPage,
  tagsIndexPage,
} from './templates';

const cover = { src: '/images/a.png', alt: '', width: 1200, height: 630 };

function post(n: number, extra: Partial<PostCard> = {}): PostCard {
  return {
    slug: `post-${n}`,
    title: `Post number ${n}`,
    description: `Description of post number ${n}, long enough to satisfy the fifty character minimum.`,
    datePublished: '2026-03-01',
    dateModified: '2026-03-01',
    tags: ['azure', '.net', 'ai', 'mcp'],
    cover,
    words: 500,
    minutes: 3,
    ...extra,
  };
}

const cards = [post(1), post(2), post(3, { cover: undefined })];
const listing = (page = 1, pages = 1, basePath = '/'): ListingView => ({ cards, page, pages, basePath });
const tag: TagSummary = { slug: 'dotnet', label: '.NET', count: 3 };
const topTags: TagSummary[] = [
  ...Array.from({ length: TOP_TAGS + 2 }, (_, i) => ({ slug: `t${i}`, label: `T${i}`, count: 2 })),
  { slug: 'once', label: 'Once', count: 1 },
];

const entry = (extra: Partial<Entry['fm']> = {}): Entry => ({
  file: 'x.md',
  body: '',
  fm: {
    title: 'A post title',
    description: 'A description of this post that is comfortably longer than fifty characters.',
    slug: 'a-post',
    datePublished: '2026-03-01',
    dateModified: '2026-04-02',
    tags: ['.net', 'azure'],
    relatedServices: ['/agent-kit'],
    ...extra,
  },
});
const nav = (extra: Partial<PostNav> = {}): PostNav => ({
  cover: { ...cover, alt: 'Cover' },
  newer: post(1),
  older: post(2),
  related: [post(3), post(4), post(5), post(6)],
  tags: [tag, { slug: 'azure', label: 'Azure', count: 2 }],
  ...extra,
});
const body = { html: '<p>Body</p>', words: 900 };

const pageKinds: Record<string, string> = {
  home: homePage(listing(1, 3), topTags),
  homePage2: homePage(listing(2, 3), topTags),
  tag: tagPage(tag, listing(1, 1, '/tag/dotnet')),
  tagPage2: tagPage(tag, listing(2, 3, '/tag/dotnet')),
  topics: tagsIndexPage(topTags),
  archive: archivePage([{ year: '2026', cards }]),
  search: searchPage(),
  post: postPage(entry(), body, nav()),
  static: staticPage(entry({ slug: 'about', title: 'About' }), body),
  notFound: notFoundPage(),
};

const dom = (name: string) => parse(pageKinds[name]!);
const metaContent = (html: string, selector: string) => parse(html).querySelector(selector)?.getAttribute('content');
const jsonLd = (name: string) =>
  dom(name)
    .querySelectorAll('script[type="application/ld+json"]')
    .map((s) => JSON.parse(s.text) as Record<string, unknown>);

describe('headings and head', () => {
  it.each([
    ['home', 'King David Consulting Tech Blog'],
    ['homePage2', 'Latest posts — page 2 of 3'],
    ['tag', 'Posts on .NET'],
    ['tagPage2', 'Posts on .NET — page 2 of 3'],
    ['topics', 'Topics'],
    ['archive', 'Archive'],
    ['search', 'Search the blog'],
    ['post', 'A post title'],
    ['static', 'About'],
    ['notFound', 'Page not found'],
  ])('%s has one h1', (name, text) => {
    expect(
      dom(name)
        .querySelectorAll('h1')
        .map((h) => h.text),
    ).toEqual([text]);
  });

  it.each([
    ['home', '/'],
    ['homePage2', '/page/2'],
    ['tag', '/tag/dotnet'],
    ['tagPage2', '/tag/dotnet/page/2'],
    ['topics', '/tags'],
    ['archive', '/archive'],
    ['post', '/a-post'],
    ['static', '/page/about'],
  ])('%s is indexable with a canonical', (name, path) => {
    expect(dom(name).querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(`${BLOG_ORIGIN}${path}`);
    expect(metaContent(pageKinds[name]!, 'meta[name="robots"]')).toBe('max-snippet:-1, max-image-preview:large, max-video-preview:-1');
  });

  it.each(['search', 'notFound'])('%s is noindex without canonical or og:url', (name) => {
    expect(metaContent(pageKinds[name]!, 'meta[name="robots"]')).toBe('noindex');
    expect(dom(name).querySelector('link[rel="canonical"]')).toBeNull();
    expect(dom(name).querySelector('meta[property="og:url"]')).toBeNull();
    expect(jsonLd(name)).toEqual([]);
  });

  it('keeps titles and descriptions within limits and unique', () => {
    const titles = new Set<string>();
    for (const [name, html] of Object.entries(pageKinds)) {
      const title = parse(html).querySelector('title')!.text;
      const description = metaContent(html, 'meta[name="description"]')!;
      expect(title.length, name).toBeLessThanOrEqual(65);
      expect(description.length, name).toBeGreaterThanOrEqual(50);
      expect(description.length, name).toBeLessThanOrEqual(160);
      titles.add(title);
    }
    expect(titles.size).toBe(Object.keys(pageKinds).length);
    expect(metaContent(pageKinds.home!, 'meta[name="description"]')).toBe(HOME_DESCRIPTION);
  });

  it('emits the shared head tags, scripts and header search', () => {
    for (const [name, html] of Object.entries(pageKinds)) {
      const root = parse(html);
      expect(root.querySelector('html')?.getAttribute('lang')).toBe('en');
      expect(metaContent(html, 'meta[property="og:locale"]')).toBe('en_US');
      expect(metaContent(html, 'meta[name="color-scheme"]')).toBe('light dark');
      expect(root.querySelectorAll('meta[name="theme-color"]')).toHaveLength(2);
      const scripts = root.querySelectorAll('script').filter((s) => s.getAttribute('type') !== 'application/ld+json');
      expect(
        scripts.map((s) => s.getAttribute('src')),
        name,
      ).toEqual(name === 'search' ? ['/b.js', '/search.js'] : name === 'notFound' ? [] : ['/b.js']);
      expect(scripts.every((s) => s.text === '')).toBe(true);
      expect(root.querySelector('header form') === null, name).toBe(name === 'search');
    }
    const input = dom('home').querySelector('header input')!;
    expect(input.attributes).toMatchObject({
      type: 'search',
      name: 'q',
      autocomplete: 'off',
      spellcheck: 'false',
      enterkeyhint: 'search',
    });
    expect(dom('home').querySelector(`label[for="${input.getAttribute('id')}"]`)?.text).toBe('Search posts');
    expect(input.getAttribute('placeholder')).toBe('Search posts');
    expect(dom('search').querySelector('#search-q')?.getAttribute('placeholder')).toBe('Search posts');
  });

  it.each([
    ['home', 'Latest'],
    ['tag', 'Topics'],
    ['archive', 'Archive'],
  ])('%s marks the current section', (name, label) => {
    expect(dom(name).querySelector('.primary-nav [aria-current="page"]')?.text).toBe(label);
  });
});

describe('listings', () => {
  it('links prev and next from a middle page and marks the current page', () => {
    const root = dom('homePage2');
    expect(root.querySelector('link[rel="prev"]')?.getAttribute('href')).toBe(`${BLOG_ORIGIN}/`);
    expect(root.querySelector('link[rel="next"]')?.getAttribute('href')).toBe(`${BLOG_ORIGIN}/page/3`);
    const pager = root.querySelector('nav[aria-label="Pagination"]')!;
    expect(pager.querySelector('[aria-current="page"]')?.text).toBe('2');
    expect(pager.querySelectorAll('a').map((a) => [a.text, a.getAttribute('href')])).toEqual([
      ['Newer', '/'],
      ['1', '/'],
      ['3', '/page/3'],
      ['Older', '/page/3'],
    ]);
    expect(dom('home').querySelector('link[rel="prev"]')).toBeNull();
    expect(dom('tag').querySelector('nav[aria-label="Pagination"]')).toBeNull();
  });

  it('puts the hero only on home page 1', () => {
    const hero = dom('home').querySelector('.hero img')!;
    expect(hero.getAttribute('fetchpriority')).toBe('high');
    expect(hero.getAttribute('loading')).toBeUndefined();
    expect(dom('home').querySelectorAll('.hero')).toHaveLength(1);
    expect(dom('home').querySelector('.eyebrow')?.text).toBe('Latest');
    expect(dom('homePage2').querySelector('.hero')).toBeNull();
    expect(dom('tag').querySelector('.hero')).toBeNull();
  });

  it('orders home page 1 as hero, tag bar, card grid', () => {
    const order = dom('home')
      .querySelectorAll('main > *')
      .map((el) => el.getAttribute('class'))
      .filter((name) => name !== undefined);
    expect(order.slice(0, 3)).toEqual(['card hero', 'tag-bar', 'card-grid']);
  });

  it('renders lazy sized images, one link per card and a placeholder without a cover', () => {
    const [first, , last] = dom('tag').querySelectorAll('.card');
    expect(first!.querySelector('img')!.attributes).toMatchObject({ loading: 'lazy', width: '1200', height: '630', alt: 'Post number 1' });
    expect(first!.querySelectorAll('a')).toHaveLength(1);
    expect(first!.querySelectorAll('.chip').map((c) => c.text)).toEqual(['Azure', '.NET', 'AI']);
    expect(first!.querySelector('time')?.text).toBe('Mar 1, 2026');
    expect(last!.querySelector('img')).toBeNull();
    expect(last!.querySelector('.card-placeholder')).not.toBeNull();
  });

  it('shows only repeated tags in the tag bar, at most TOP_TAGS', () => {
    const links = dom('home')
      .querySelector('nav[aria-label="Topics"]')!
      .querySelectorAll('a')
      .map((a) => a.getAttribute('href'));
    expect(links).toEqual([...topTags.slice(0, TOP_TAGS).map((t) => `/tag/${t.slug}`), '/tags']);
    const onlyOnce = parse(homePage(listing(), [{ slug: 'once', label: 'Once', count: 1 }]));
    expect(onlyOnce.querySelectorAll('.tag-bar a')).toHaveLength(1);
  });

  it('lists topics A to Z and archive years', () => {
    expect(dom('topics').querySelectorAll('.topic-list li')).toHaveLength(topTags.length);
    expect(dom('topics').querySelector('.topic-list a')?.text).toBe('Once');
    expect(dom('archive').querySelector('h2')?.text).toBe('2026');
    expect(dom('archive').querySelectorAll('.archive-list time')).toHaveLength(3);
  });
});

describe('post page', () => {
  it('matches visible breadcrumbs to JSON-LD', () => {
    const items = dom('post').querySelectorAll('nav[aria-label="Breadcrumb"] li');
    const list = jsonLd('post')[1] as { itemListElement: { name: string; item: string }[] };
    expect(items.map((li) => li.text)).toEqual(list.itemListElement.map((i) => i.name));
    expect(items.slice(0, -1).map((li) => absolute(li.querySelector('a')!.getAttribute('href')!))).toEqual(
      list.itemListElement.slice(0, -1).map((i) => i.item),
    );
    expect(items.at(-1)!.getAttribute('aria-current')).toBe('page');
    expect(items.at(-1)!.querySelector('a')).toBeNull();
  });

  it('adds article metas, tag links, newer and older, and related cards', () => {
    const root = dom('post');
    expect(metaContent(pageKinds.post!, 'meta[property="article:published_time"]')).toBe('2026-03-01');
    expect(metaContent(pageKinds.post!, 'meta[property="article:modified_time"]')).toBe('2026-04-02');
    expect(root.querySelectorAll('meta[property="article:tag"]').map((m) => m.getAttribute('content'))).toEqual(['.NET', 'Azure']);
    expect(root.querySelector('.post-header a.chip')?.getAttribute('href')).toBe('/tag/dotnet');
    expect(root.querySelector('.post-header .meta')?.text).toContain('Updated Apr 2, 2026');
    expect(root.querySelectorAll('nav[aria-label="More posts"] a').map((a) => a.text)).toEqual([
      '← Newer: Post number 1',
      'Older: Post number 2 →',
    ]);
    expect(root.querySelectorAll('.related-posts .card')).toHaveLength(3);
    expect(root.querySelectorAll('.related-posts h3')).toHaveLength(3);
    expect(root.querySelector('.related')).not.toBeNull();
    expect(root.querySelector('img.cover')?.getAttribute('fetchpriority')).toBe('high');
    expect(jsonLd('post')[0]).toMatchObject({ wordCount: 900, image: [`${BLOG_ORIGIN}/images/a.png`, `${BLOG_ORIGIN}/og/a-post.png`] });
  });

  it('omits empty sections and an unchanged update date', () => {
    const html = postPage(
      entry({ dateModified: '2026-03-01' }),
      body,
      nav({ related: [], newer: undefined, older: undefined, cover: undefined }),
    );
    const root = parse(html);
    expect(root.querySelector('.related-posts')).toBeNull();
    expect(root.querySelector('.more-posts')).toBeNull();
    expect(root.querySelector('img.cover')).toBeNull();
    expect(root.querySelector('.post-header .meta')?.text).not.toContain('Updated');
  });

  it('escapes values', () => {
    const title = '<script>alert(1)</script>';
    const html = [
      postPage(
        entry({ title }),
        body,
        nav({ newer: post(1, { title }), related: [post(2, { title, description: `${title} `.repeat(3) })] }),
      ),
      tagPage({ slug: 'x', label: title, count: 1 }, listing(1, 1, '/tag/x')),
      tagsIndexPage([{ slug: 'x', label: title, count: 1 }]),
    ].join('');
    expect(html).not.toContain('<script>alert');
    expect(html).toContain('&lt;script&gt;alert');
  });
});

describe('layout header and footer', () => {
  it('links the brand back to the main site with a decorative arrow', () => {
    const brand = dom('home').querySelector('header a.brand')!;
    expect(brand.getAttribute('href')).toBe('https://kingdavidconsulting.com');
    expect(brand.text).toBe('← Back to main site');
    const arrow = brand.querySelector('[aria-hidden="true"]')!;
    expect(arrow.text).toBe('←');
    arrow.remove();
    expect(brand.text.trim()).toBe('Back to main site');
  });

  it('points About and Contact in the footer at the main site', () => {
    const links = new Map(
      dom('home')
        .querySelectorAll('.site-footer a')
        .map((a) => [a.text, a.getAttribute('href')]),
    );
    expect(links.get('About')).toBe('https://kingdavidconsulting.com/about');
    expect(links.get('Contact')).toBe('https://kingdavidconsulting.com/contact?utm_source=blog&utm_medium=referral&utm_campaign=footer');
    expect(dom('home').querySelector('.copyright')?.text).toBe('© King David Consulting LLC');
  });

  it('renders no mailto link on any page kind', () => {
    for (const [name, html] of Object.entries(pageKinds)) expect(html, name).not.toContain('mailto:');
  });
});

describe('static and search pages', () => {
  it('describes the about page as an AboutPage and others as a WebPage', () => {
    expect(jsonLd('static')[0]).toMatchObject({ '@type': 'AboutPage' });
    expect(staticPage(entry({ slug: 'contact' }), body)).toContain('"@type":"WebPage"');
  });

  it('renders the search form, status, results and noscript fallback', () => {
    const root = dom('search');
    expect(root.querySelector('form#search-form')?.getAttribute('action')).toBe('/search');
    expect(root.querySelector('label[for="search-q"]')?.text).toBe('Search posts');
    expect(root.querySelector('#search-status')?.getAttribute('aria-live')).toBe('polite');
    expect(root.querySelector('ol#search-results.search-results')).not.toBeNull();
    expect(pageKinds.search).toContain('Search needs JavaScript.');
  });
});

describe('stylesheet', () => {
  it('has a rule for every emitted class and no rule for any other', () => {
    const css = readFileSync(new URL('../public/styles.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const selectors = css.match(/[^{}]+(?=\{)/g)!.join(' ');
    const styled = new Set([...selectors.matchAll(/\.([a-z][\w-]*)/g)].map((m) => m[1]!));
    const emitted = new Set(
      Object.values(pageKinds).flatMap((html) =>
        parse(html)
          .querySelectorAll('[class]')
          .flatMap((el) => el.getAttribute('class')!.split(' ')),
      ),
    );
    // Added at run time by search.ts, or by the Markdown pipeline.
    for (const name of ['search-hit', 'search-meta', 'search-tag', 'search-snippet', 'table-scroll', 'shiki']) emitted.add(name);
    expect([...emitted].sort()).toEqual([...styled].sort());
  });
});
