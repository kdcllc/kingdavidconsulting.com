import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { build as esbuild } from 'esbuild';
import { BuildError, loadContent, type Entry } from './content';
import { llmsTxt, robots, rss, sitemap, type SitemapEntry } from './feeds';
import { BLOG_NAME } from './jsonld';
import { ogImage } from './og';
import { imageSize, renderMarkdown } from './markdown';
import { SEARCH_INDEX_PATH, SEARCH_SCRIPT_PATH } from './searchDom';
import { searchDoc, searchIndexJson } from './searchIndex';
import {
  absolute,
  adjacent,
  assertRoutes,
  collectTags,
  type Cover,
  type ListingView,
  outFile,
  paginate,
  postCard,
  type PostCard,
  relatedPosts,
  routes,
  summarize,
  tagSlug,
  type TagSummary,
  yearGroups,
} from './site';
import { archivePage, homePage, notFoundPage, ogPath, postPage, searchPage, staticPage, tagPage, tagsIndexPage } from './templates';

const BLOG_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO_ROOT = path.dirname(BLOG_DIR);

export interface BuildOptions {
  content: string;
  out: string;
}

/** `--content` and `--out`; relative paths resolve against the repo root. */
export function parseBuildArgs(argv: string[]): BuildOptions {
  const { values } = parseArgs({ args: argv, options: { content: { type: 'string' }, out: { type: 'string' } } });
  return {
    content: path.resolve(REPO_ROOT, values.content ?? 'blog/content'),
    out: path.resolve(REPO_ROOT, values.out ?? 'blog/dist'),
  };
}

const contains = (parent: string, child: string) => {
  const relative = path.relative(parent, child);
  return relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
};

/** The output is emptied first, so it must not hold the sources. */
function assertSafeOut({ content, out }: BuildOptions): void {
  if ([BLOG_DIR, content].some((source) => contains(out, source)) || contains(content, out)) {
    throw new BuildError(`${out}: out: would delete or overwrite sources`);
  }
}

/** A post slug must not claim another page's share image. */
function assertImageNames(posts: Entry[], pages: Entry[]): void {
  const taken = new Set([ogPath.home, ...pages.map(({ fm }) => ogPath.page(fm.slug))]);
  const clash = posts.find(({ fm }) => taken.has(ogPath.post(fm.slug)));
  if (clash) throw new BuildError(`${clash.file}: slug: is reserved by another page's share image`);
}

/** A minified browser bundle of one file in `src`. */
async function browserScript(entry: string): Promise<Uint8Array> {
  const result = await esbuild({
    entryPoints: [path.join(BLOG_DIR, 'src', entry)],
    bundle: true,
    format: 'iife',
    minify: true,
    write: false,
  });
  return result.outputFiles[0]!.contents;
}

/** The pages of one listing, newest posts first. */
function listingViews(cards: PostCard[], basePath: string): ListingView[] {
  const chunks = paginate(cards);
  return chunks.map((chunk, index) => ({ cards: chunk, page: index + 1, pages: chunks.length, basePath }));
}

/** A sitemap entry dated by the newest change among the posts the page lists. */
function listedEntry(urlPath: string, cards: PostCard[]): SitemapEntry {
  return {
    loc: absolute(urlPath),
    lastmod: cards
      .map((card) => card.dateModified)
      .sort()
      .at(-1),
  };
}

/** The post's own tags in frontmatter order, one per slug, with site-wide counts. */
function ownTags(tags: string[], summaries: ReadonlyMap<string, TagSummary>): TagSummary[] {
  return [...new Set(tags.map(tagSlug))].flatMap((slug) => summaries.get(slug) ?? []);
}

export async function buildSite(options: BuildOptions): Promise<void> {
  assertSafeOut(options);
  const { posts, pages, imagesDir } = await loadContent(options.content);
  assertImageNames(posts, pages);
  assertRoutes(
    posts.map(({ fm }) => ({ slug: fm.slug })),
    pages.map(({ fm }) => ({ slug: fm.slug })),
  );

  await rm(options.out, { recursive: true, force: true });
  const write = async (file: string, data: string | Uint8Array) => {
    const target = path.join(options.out, file);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, data);
  };

  await cp(path.join(BLOG_DIR, 'public'), options.out, { recursive: true });
  if (existsSync(imagesDir)) await cp(imagesDir, path.join(options.out, 'images'), { recursive: true });
  const swaConfig = path.join(BLOG_DIR, 'staticwebapp.config.json');
  if (existsSync(swaConfig)) await cp(swaConfig, path.join(options.out, 'staticwebapp.config.json'));

  // Each body is rendered once; the cards need every word count before any post page is written.
  const rendered = [];
  for (const post of posts) {
    const { fm, body, file } = post;
    const context = { imagesDir, file };
    const cover: Cover | undefined = fm.cover
      ? { src: fm.cover, alt: fm.coverAlt ?? '', ...(await imageSize(fm.cover, context)) }
      : undefined;
    const html = await renderMarkdown(body, context);
    rendered.push({ post, html, cover, card: postCard(post, html.words, cover) });
  }
  const cards = rendered.map(({ card }) => card);
  const tags = collectTags(cards);
  const summaries = tags.map(summarize);
  const tagsBySlug = new Map(summaries.map((tag) => [tag.slug, tag]));

  for (const { post, html, cover } of rendered) {
    const { fm, body } = post;
    const nav = {
      ...(cover ? { cover } : {}),
      ...adjacent(cards, fm.slug),
      related: relatedPosts(cards, fm.slug),
      tags: ownTags(fm.tags, tagsBySlug),
    };
    await write(outFile(routes.post(fm.slug)), postPage(post, html, nav));
    await write(`${fm.slug}.md`, `# ${fm.title}\n\n${body}`);
    await write(ogPath.post(fm.slug), await ogImage(fm.title));
  }
  for (const page of pages) {
    const { fm, body, file } = page;
    await write(outFile(routes.staticPage(fm.slug)), staticPage(page, await renderMarkdown(body, { imagesDir, file })));
    await write(ogPath.page(fm.slug), await ogImage(fm.title));
  }

  const listed: SitemapEntry[] = [];
  for (const view of listingViews(cards, '/')) {
    const urlPath = routes.listing(view.basePath, view.page);
    await write(outFile(urlPath), homePage(view, summaries));
    if (view.page > 1) listed.push(listedEntry(urlPath, view.cards));
  }
  for (const tag of tags) {
    for (const view of listingViews(tag.cards, routes.tag(tag.slug))) {
      const urlPath = routes.listing(view.basePath, view.page);
      await write(outFile(urlPath), tagPage(summarize(tag), view));
      listed.push(listedEntry(urlPath, view.cards));
    }
  }
  await write(outFile(routes.tags), tagsIndexPage(summaries));
  await write(outFile(routes.archive), archivePage(yearGroups(cards)));
  await write(outFile(routes.search), searchPage());
  listed.push(listedEntry(routes.tags, cards), listedEntry(routes.archive, cards));

  await write(ogPath.home, await ogImage(BLOG_NAME));
  await write('404.html', notFoundPage());
  await write('rss.xml', rss(posts));
  await write('sitemap.xml', sitemap(posts, pages, listed));
  await write('robots.txt', robots());
  await write('llms.txt', llmsTxt(posts, pages));
  await write(SEARCH_INDEX_PATH.slice(1), searchIndexJson(rendered.map(({ card, html }) => searchDoc(card, html.html))));
  await write('b.js', await browserScript('beacon.ts'));
  await write(SEARCH_SCRIPT_PATH.slice(1), await browserScript('search.ts'));
}
