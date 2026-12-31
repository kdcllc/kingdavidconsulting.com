// Builds the real blog/content into a temp directory, then checks navigation, search and SEO the way
// a visitor and a crawler would. Expectations come from the posts' frontmatter. Local only.
import { spawnSync } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse, type HTMLElement } from 'node-html-parser';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { BLOG_ORIGIN, parsePost, type PostFrontmatter } from '../../api/src/shared/blogPost';
import { ORG_ID } from '../src/jsonld';
import { normalize, search } from '../src/searchCore';
import { SEARCH_INDEX_PATH, type SearchDoc } from '../src/searchDom';
import { outFile, POSTS_PER_PAGE, routes, tagSlug, TOP_TAGS } from '../src/site';

const BLOG_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

let dist: string;
let files: Map<string, string>;
let posts: PostFrontmatter[]; // non-draft, newest first
let docs: SearchDoc[];

const page = (urlPath: string): HTMLElement => {
  const html = files.get(outFile(urlPath));
  if (html === undefined) throw new Error(`no page is built for ${urlPath}`);
  return parse(html);
};
const hrefs = (root: HTMLElement, selector: string): string[] => root.querySelectorAll(selector).map((a) => a.getAttribute('href') ?? '');
const cardLinks = (root: HTMLElement, scope = ''): string[] => hrefs(root, `${scope} article.card .card-title a`);
const urlsOf = (list: PostFrontmatter[]): string[] => list.map((p) => routes.post(p.slug));
const byUrl = (url: string): PostFrontmatter => {
  const found = posts.find((p) => routes.post(p.slug) === url);
  if (!found) throw new Error(`no post at ${url}`);
  return found;
};

/** Tag slug to the URLs of the posts that carry it. */
const expectedTags = (): Map<string, Set<string>> => {
  const tags = new Map<string, Set<string>>();
  for (const post of posts) {
    for (const slug of post.tags.map(tagSlug)) tags.set(slug, (tags.get(slug) ?? new Set()).add(routes.post(post.slug)));
  }
  return tags;
};

/** The URL path that serves each built page, except the 404 page. */
const urlPaths = (): string[] =>
  [...files.keys()]
    .filter((f) => f === 'index.html' || f.endsWith('/index.html'))
    .map((f) => (f === 'index.html' ? '/' : `/${f.slice(0, -'/index.html'.length)}`));

const isNoindex = (root: HTMLElement): boolean =>
  (root.querySelector('meta[name="robots"]')?.getAttribute('content') ?? '').includes('noindex');
const indexable = (): string[] => urlPaths().filter((p) => !isNoindex(page(p)));

const jsonLd = (root: HTMLElement): Record<string, unknown>[] =>
  root.querySelectorAll('script[type="application/ld+json"]').map((s) => JSON.parse(s.rawText) as Record<string, unknown>);

beforeAll(async () => {
  dist = await mkdtemp(path.join(tmpdir(), 'blog-site-'));
  const build = spawnSync(process.execPath, ['--import', 'tsx', path.join(BLOG_DIR, 'scripts', 'build.ts'), '--out', dist], {
    cwd: BLOG_DIR,
    encoding: 'utf8',
  });
  expect(build.status, build.stderr).toBe(0);

  const entries = await readdir(dist, { recursive: true, withFileTypes: true });
  const names = entries.filter((e) => e.isFile()).map((e) => path.join(e.parentPath, e.name));
  files = new Map(
    await Promise.all(names.map(async (n) => [path.relative(dist, n).split(path.sep).join('/'), await readFile(n, 'utf8')] as const)),
  );

  const postDir = path.join(BLOG_DIR, 'content', 'posts');
  const sources = await Promise.all(
    (await readdir(postDir)).filter((f) => f.endsWith('.md')).map((f) => readFile(path.join(postDir, f), 'utf8')),
  );
  posts = sources
    .map((source) => {
      const parsed = parsePost(source);
      if ('error' in parsed) throw new Error(String(parsed.error));
      return parsed.data as unknown as PostFrontmatter;
    })
    .filter((fm) => !fm.draft)
    .sort((a, b) => b.datePublished.localeCompare(a.datePublished));

  docs = JSON.parse(files.get(SEARCH_INDEX_PATH.slice(1)) ?? 'null') as SearchDoc[];
}, 180_000);

afterAll(async () => {
  if (dist) await rm(dist, { recursive: true, force: true });
});

describe('home page', () => {
  it('shows one hero card for the newest post with a high-priority cover', () => {
    const heroes = page('/').querySelectorAll('article.card.hero');
    expect(heroes).toHaveLength(1);
    const shown = byUrl(heroes[0]!.querySelector('.card-title a')!.getAttribute('href')!);
    expect(shown.datePublished).toBe(posts[0]!.datePublished);
    const img = heroes[0]!.querySelector('img')!;
    expect(img.getAttribute('src')).toBe(shown.cover);
    expect(img.getAttribute('fetchpriority')).toBe('high');
    expect(img.getAttribute('loading')).toBeUndefined();
  });

  it('shows the newest page of posts, with sized, described, lazy images in the grid', () => {
    const home = page('/');
    const links = cardLinks(home, 'main');
    expect(links).toHaveLength(Math.min(POSTS_PER_PAGE, posts.length));
    expect(new Set(links).size).toBe(links.length);
    const oldestShown = links.map((url) => byUrl(url).datePublished).sort()[0]!;
    for (const post of posts.filter((p) => !links.includes(routes.post(p.slug)))) {
      expect(post.datePublished <= oldestShown, post.slug).toBe(true);
    }

    const grid = home.querySelectorAll('.card-grid article.card');
    expect(grid).toHaveLength(links.length - 1);
    for (const card of grid) {
      const img = card.querySelector('img')!;
      expect(img, card.text).toBeTruthy();
      expect(Number(img.getAttribute('width'))).toBeGreaterThan(0);
      expect(Number(img.getAttribute('height'))).toBeGreaterThan(0);
      expect(img.getAttribute('alt')?.trim()).toBeTruthy();
      expect(img.getAttribute('loading')).toBe('lazy');
    }
  });
});

describe('pagination', () => {
  const pageCount = (): number => Math.ceil(posts.length / POSTS_PER_PAGE);

  it('builds ceil(posts / page size) listing pages holding every post once', () => {
    const numbered = urlPaths().filter((p) => /^\/page\/\d+$/.test(p));
    expect(numbered.sort()).toEqual(Array.from({ length: pageCount() - 1 }, (_, i) => `/page/${i + 2}`).sort());
    const listed = ['/', ...numbered].flatMap((p) => cardLinks(page(p), 'main'));
    expect(listed.sort()).toEqual(urlsOf(posts).sort());
  });

  it('links only to pages that exist from every Pagination nav', () => {
    const links = urlPaths().flatMap((p) => hrefs(page(p), 'nav[aria-label="Pagination"] a'));
    expect(links.length > 0).toBe(pageCount() > 1);
    for (const href of links) expect(files.has(outFile(href)), href).toBe(true);
  });

  it('points page 2 back to the home page and canonicalizes itself', () => {
    expect(pageCount()).toBeGreaterThan(1);
    const second = page('/page/2');
    expect(second.querySelector('link[rel="prev"]')?.getAttribute('href')).toBe(`${BLOG_ORIGIN}/`);
    expect(second.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(`${BLOG_ORIGIN}/page/2`);
  });
});

describe('tags', () => {
  it('lists on each tag page exactly the posts carrying that tag', () => {
    for (const [slug, expected] of expectedTags()) {
      const listed: string[] = [];
      for (let n = 1; n <= Math.ceil(expected.size / POSTS_PER_PAGE); n++) {
        listed.push(...cardLinks(page(routes.listing(routes.tag(slug), n)), 'main'));
      }
      expect(listed.sort(), slug).toEqual([...expected].sort());
    }
    const built = urlPaths().filter((p) => /^\/tag\/[^/]+$/.test(p));
    expect(built.sort()).toEqual([...expectedTags().keys()].map(routes.tag).sort());
  });

  it('lists every tag with its post count on the topics page', () => {
    const shown = page(routes.tags)
      .querySelectorAll('ul.topic-list li')
      .map((li) => [li.querySelector('a')!.getAttribute('href'), Number(li.querySelector('.count')!.text)]);
    const expected = [...expectedTags()].map(([slug, urls]) => [routes.tag(slug), urls.size]);
    expect(shown.sort()).toEqual(expected.sort());
  });

  it('keeps the home tag bar to the most used tags that have at least two posts', () => {
    const counts = new Map([...expectedTags()].map(([slug, urls]) => [routes.tag(slug), urls.size]));
    const bar = hrefs(page('/'), 'nav.tag-bar a.chip');
    const eligible = [...counts.values()].filter((n) => n >= 2).sort((a, b) => b - a);
    expect(bar.length).toBeLessThanOrEqual(TOP_TAGS);
    expect(bar.map((href) => counts.get(href))).toEqual(eligible.slice(0, TOP_TAGS));
  });
});

describe('archive', () => {
  it('lists every post once under its publication year, newest year first', () => {
    const archive = page(routes.archive);
    const years = archive.querySelectorAll('main h2').map((h) => h.text.trim());
    const lists = archive.querySelectorAll('ul.archive-list');
    expect(years).toEqual([...new Set(posts.map((p) => p.datePublished.slice(0, 4)))].sort().reverse());
    expect(lists).toHaveLength(years.length);
    lists.forEach((list, i) => {
      const expected = posts.filter((p) => p.datePublished.startsWith(years[i]!));
      expect(hrefs(list, 'a').sort(), years[i]).toEqual(urlsOf(expected).sort());
    });
  });
});

describe('post pages', () => {
  const neighbour = (url: string, prefix: string): string | undefined =>
    page(url)
      .querySelectorAll('nav.more-posts a')
      .find((a) => a.text.trim().includes(prefix))
      ?.getAttribute('href');

  it('has breadcrumbs from the blog home to the post and working tag links', () => {
    for (const post of posts) {
      const root = page(routes.post(post.slug));
      const crumbs = root.querySelectorAll('nav.crumbs li');
      expect(crumbs[0]?.querySelector('a')?.getAttribute('href'), post.slug).toBe('/');
      expect(crumbs.at(-1)?.getAttribute('aria-current')).toBe('page');
      expect(crumbs.at(-1)?.text.trim()).toBe(post.title);
      for (const href of hrefs(root, 'nav.crumbs a')) expect(files.has(outFile(href)), href).toBe(true);

      const tags = hrefs(root, '.post-header .chips a');
      expect(tags.sort(), post.slug).toEqual([...new Set(post.tags.map((t) => routes.tag(tagSlug(t))))].sort());
      for (const href of tags) expect(files.has(outFile(href)), href).toBe(true);
    }
  });

  it('chains newer and older links through all posts in date order', () => {
    const first = urlsOf(posts).filter((url) => neighbour(url, 'Newer:') === undefined);
    expect(first).toHaveLength(1);
    const chain = [first[0]!];
    let next = neighbour(first[0]!, 'Older:');
    while (next !== undefined && chain.length <= posts.length) {
      expect(neighbour(next, 'Newer:'), next).toBe(chain.at(-1));
      chain.push(next);
      next = neighbour(next, 'Older:');
    }
    expect([...chain].sort()).toEqual(urlsOf(posts).sort());
    expect(chain.map((url) => byUrl(url).datePublished)).toEqual(posts.map((p) => p.datePublished));
  });

  it('offers at most three related posts that share a tag and are not the post itself', () => {
    for (const post of posts) {
      const url = routes.post(post.slug);
      const related = cardLinks(page(url), '.related-posts');
      const own = new Set(post.tags.map(tagSlug));
      const sharing = posts.filter((p) => p.slug !== post.slug && p.tags.some((t) => own.has(tagSlug(t))));
      expect(related.length, url).toBe(Math.min(3, sharing.length));
      expect(related).not.toContain(url);
      for (const href of related) expect(urlsOf(sharing), url).toContain(href);
    }
  });
});

describe('search', () => {
  it('indexes one document with body text per post', () => {
    expect(docs.map((d) => d.url).sort()).toEqual(urlsOf(posts).sort());
    for (const doc of docs) expect(doc.text.trim().length, doc.url).toBeGreaterThan(0);
  });

  it('ranks a post first for a word only its title has, for three posts', () => {
    const words = (title: string): string[] => normalize(title).match(/[a-z0-9]{4,}/g) ?? [];
    const picks = posts.flatMap((post) => {
      const word = words(post.title)
        .filter((w) => posts.every((p) => p === post || !normalize(p.title).includes(w)))
        .sort((a, b) => b.length - a.length)[0];
      return word ? [{ post, word }] : [];
    });
    expect(picks.length).toBeGreaterThanOrEqual(3);
    for (const { post, word } of picks.slice(0, 3)) {
      expect(search(docs, word)[0]?.doc.url, word).toBe(routes.post(post.slug));
    }
  });

  it('does not match a post on a word found only in its code blocks', () => {
    let found: { url: string; token: string } | undefined;
    for (const post of posts) {
      const url = routes.post(post.slug);
      const article = page(url).querySelector('article')!;
      // The parser keeps a <pre> body as raw markup, so it is parsed again to get the code text.
      const code = article.querySelectorAll('pre').map((pre) => parse(pre.innerHTML).text);
      article.querySelectorAll('pre').forEach((pre) => pre.remove());
      const prose = normalize(`${article.text} ${post.title} ${post.description} ${post.tags.join(' ')}`);
      const token = (normalize(code.join(' ')).match(/[a-z]{7,}/g) ?? []).find((t) => !prose.includes(t));
      if (token) {
        found = { url, token };
        break;
      }
    }
    expect(found, 'some post has a word that is only in code').toBeDefined();
    expect(
      search(docs, found!.token, docs.length).map((hit) => hit.doc.url),
      found!.token,
    ).not.toContain(found!.url);
  });

  it('serves a noindex search page with its scripts, live status and no-script links', () => {
    const root = page(routes.search);
    expect(isNoindex(root)).toBe(true);
    expect(root.querySelector('link[rel="canonical"]')).toBeNull();
    const scripts = root.querySelectorAll('script[src]').map((s) => s.getAttribute('src'));
    expect(scripts).toEqual(expect.arrayContaining(['/search.js', '/b.js']));
    for (const src of scripts) expect(files.has(src!.slice(1)), src).toBe(true);
    expect(root.querySelector('#search-status')?.getAttribute('aria-live')).toBe('polite');
    const fallback = parse(root.querySelector('noscript')!.innerHTML);
    expect(hrefs(fallback, 'a')).toEqual([routes.tags, routes.archive]);
  });
});

describe('main-site alignment', () => {
  const MAIN_SITE = 'https://kingdavidconsulting.com';

  it('permanently redirects the old about page and its Markdown copy to the main site, and builds neither', async () => {
    const config = JSON.parse(await readFile(path.join(BLOG_DIR, 'staticwebapp.config.json'), 'utf8')) as {
      routes: { route: string; redirect?: string; statusCode?: number }[];
    };
    for (const [route, redirect] of [
      ['/page/about', `${MAIN_SITE}/about`],
      ['/page/about.md', `${MAIN_SITE}/about.md`],
    ]) {
      expect(
        config.routes.filter((r) => r.route === route),
        route,
      ).toEqual([{ route, redirect, statusCode: 301 }]);
    }
    expect(files.has(outFile('/page/about'))).toBe(false);
    expect(files.has('page/about.md')).toBe(false);
  });

  it.each(['.net', '.NET', 'dotnet'])('finds every post tagged .NET or .NET Core when searching %s', (query) => {
    const tags = expectedTags();
    const expected = [...new Set([...(tags.get('dotnet') ?? []), ...(tags.get('dotnetcore') ?? [])])];
    expect(expected.length).toBeGreaterThan(0);
    const found = search(docs, query, docs.length).map((hit) => hit.doc.url);
    expect(found).toEqual(expect.arrayContaining(expected));
  });

  it('links back to the main site without any mailto on the home, a post, a tag page and search', () => {
    const tag = [...expectedTags().keys()][0]!;
    for (const urlPath of ['/', routes.post(posts[0]!.slug), routes.tag(tag), routes.search]) {
      const root = page(urlPath);
      const brand = root.querySelector('header a.brand')!;
      expect(brand.getAttribute('href'), urlPath).toBe(MAIN_SITE);
      brand.querySelectorAll('[aria-hidden="true"]').forEach((node) => node.remove());
      expect(brand.text.trim(), urlPath).toBe('Back to main site');
      expect(
        hrefs(root, '[href]').filter((href) => /^\s*mailto:/i.test(href)),
        urlPath,
      ).toEqual([]);
    }
  });
});

describe('SEO', () => {
  it('gives every indexable page a unique title and description of sensible length', () => {
    const titles: string[] = [];
    const descriptions: string[] = [];
    for (const urlPath of indexable()) {
      const root = page(urlPath);
      const title = root.querySelector('title')!.text;
      const description = root.querySelector('meta[name="description"]')!.getAttribute('content')!;
      expect(title.length, `${urlPath}: ${title}`).toBeLessThanOrEqual(65);
      expect(description.length, `${urlPath}: ${description}`).toBeGreaterThanOrEqual(50);
      expect(description.length, `${urlPath}: ${description}`).toBeLessThanOrEqual(160);
      titles.push(title);
      descriptions.push(description);
    }
    const repeated = (list: string[]) => list.filter((value, i) => list.indexOf(value) !== i);
    expect(repeated(titles)).toEqual([]);
    expect(repeated(descriptions)).toEqual([]);
  });

  it('puts each indexable URL in the sitemap once, with post cover images and no search page', () => {
    const entries = parse(files.get('sitemap.xml')!).querySelectorAll('url');
    const locs = entries.map((u) => u.querySelector('loc')!.text);
    const expected = indexable().map((p) => `${BLOG_ORIGIN}${p}`);
    expect([...locs].sort()).toEqual(expected.sort());
    expect(locs).not.toContain(`${BLOG_ORIGIN}${routes.search}`);
    for (const post of posts.filter((p) => p.cover)) {
      const entry = entries[locs.indexOf(`${BLOG_ORIGIN}${routes.post(post.slug)}`)];
      const images = entry?.querySelectorAll('image\\:loc').map((i) => i.text);
      expect(images, post.slug).toEqual([`${BLOG_ORIGIN}${post.cover}`]);
    }
  });

  it('credits every post to the main site Organization and names no Person', () => {
    for (const post of posts) {
      const articles = jsonLd(page(routes.post(post.slug))).filter((n) => n['@type'] === 'BlogPosting');
      expect(articles, post.slug).toHaveLength(1);
      expect((articles[0]!.author as Record<string, unknown>)['@id']).toBe(ORG_ID);
    }
    for (const urlPath of urlPaths()) {
      expect(JSON.stringify(jsonLd(page(urlPath))), urlPath).not.toMatch(/"@type":(\[[^\]]*)?"Person"/);
    }
  });

  it('states the content signals in robots.txt', () => {
    expect(files.get('robots.txt')).toMatch(/^Content-Signal: search=yes, ai-input=yes, ai-train=yes$/m);
  });

  it('lists the Markdown copy of every post in llms.txt', () => {
    const listed = files.get('llms.txt')!.match(/https:\/\/[^\s)]+\.md(?=\))/g) ?? [];
    expect([...listed].sort()).toEqual(posts.map((p) => `${BLOG_ORIGIN}/${p.slug}.md`).sort());
    for (const post of posts) expect(files.has(`${post.slug}.md`), post.slug).toBe(true);
  });
});
