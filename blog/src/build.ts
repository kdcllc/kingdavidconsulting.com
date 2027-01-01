import { cp, mkdir, rm, stat, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { build as esbuild } from 'esbuild';
import { parse as parseHtml } from 'node-html-parser';
import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import { unified } from 'unified';
import { BLOG_ORIGIN } from '../../api/src/shared/blogPost';
import { BuildError, loadContent, type Entry } from './content';
import { llmsTxt, robots, rss, sitemap, type SitemapEntry } from './feeds';
import { BLOG_NAME } from './jsonld';
import { ogImage } from './og';
import { imageSize, type ImageContext, renderMarkdown } from './markdown';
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

/** Extensions under `/images/` that are read as images; any other linked file only has to exist. */
const IMAGE_EXTENSIONS = new Set(['.avif', '.gif', '.jpeg', '.jpg', '.png', '.svg', '.tif', '.tiff', '.webp']);

/** The `/images/…` files a rendered body shows (`img src`) or links to on this blog (`a href`). */
function imageReferences(html: string): { shown: string[]; linked: string[] } {
  const root = parseHtml(html);
  const shown = root.querySelectorAll('img').flatMap((img) => img.getAttribute('src') ?? []);
  const linked = root.querySelectorAll('a').flatMap((a) => {
    const url = URL.parse(a.getAttribute('href') ?? '', BLOG_ORIGIN);
    return url?.origin === BLOG_ORIGIN && url.pathname.startsWith('/images/') ? [url.pathname] : [];
  });
  return { shown, linked };
}

interface MdNode {
  type: string;
  depth?: number;
  position?: { start: { offset?: number }; end: { offset?: number } };
  children?: MdNode[];
}

/**
 * The `.md` copy of a post: the title is its only h1. As in the HTML, a body that has an h1 gets every
 * heading moved down one level.
 */
function markdownCopy(title: string, body: string): string {
  const headings: MdNode[] = [];
  const walk = (node: MdNode): void => {
    if (node.type === 'heading') headings.push(node);
    node.children?.forEach(walk);
  };
  walk(unified().use(remarkParse).use(remarkGfm).parse(body));

  let text = body;
  if (headings.some((heading) => heading.depth === 1)) {
    // Last first, so the earlier offsets stay valid.
    for (const { depth = 1, position } of headings.reverse()) {
      const start = position!.start.offset!;
      const end = position!.end.offset!;
      const marks = '#'.repeat(Math.min(depth + 1, 6));
      const source = text.slice(start, end);
      // ATX (`# x`) or setext (`x` underlined with `=` or `-`), which is rewritten as ATX.
      const heading = source.startsWith('#')
        ? `${marks}${source.slice(depth)}`
        : `${marks} ${source
            .split('\n')
            .slice(0, -1)
            .map((line) => line.replace(/^[\s>]+/, '').trim())
            .join(' ')}`;
      text = text.slice(0, start) + heading + text.slice(end);
    }
  }
  return `# ${title}\n\n${text}`;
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
  const swaConfig = path.join(BLOG_DIR, 'staticwebapp.config.json');
  if (existsSync(swaConfig)) await cp(swaConfig, path.join(options.out, 'staticwebapp.config.json'));

  // Only what published posts and pages reference is copied, so draft-only images are never public.
  const images = new Set<string>();
  const imageName = (src: string) => decodeURIComponent(src.slice('/images/'.length).split(/[?#]/)[0]!);
  const useImage = async (src: string, context: ImageContext) => {
    await imageSize(src, context); // Fails the build, naming the file and `src`, unless it is a readable image.
    images.add(imageName(src));
  };
  /** A linked file that is not an image is published as it is; only a missing one fails the build. */
  const useFile = async (src: string, { imagesDir: dir, file }: ImageContext) => {
    const fail = () => new BuildError(`${file}: image: cannot read ${src} (no such file under /images/)`);
    let name: string;
    try {
      name = imageName(src);
    } catch {
      throw fail();
    }
    if (name.split('/').includes('..')) throw fail();
    const found = await stat(path.join(dir, name)).catch(() => undefined);
    if (!found?.isFile()) throw fail();
    images.add(name);
  };
  const useReferences = async (html: string, context: ImageContext) => {
    const { shown, linked } = imageReferences(html);
    for (const src of shown) await useImage(src, context);
    for (const src of linked) {
      const isImage = IMAGE_EXTENSIONS.has(path.posix.extname(src).toLowerCase());
      await (isImage ? useImage : useFile)(src, context);
    }
  };

  // Each body is rendered once; the cards need every word count before any post page is written.
  const rendered = [];
  for (const post of posts) {
    const { fm, body, file } = post;
    const context = { imagesDir, file };
    const cover: Cover | undefined = fm.cover
      ? { src: fm.cover, alt: fm.coverAlt ?? '', ...(await imageSize(fm.cover, context)) }
      : undefined;
    if (cover) images.add(imageName(cover.src)); // Already measured above.
    const html = await renderMarkdown(body, context);
    await useReferences(html.html, context);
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
    await write(`${fm.slug}.md`, markdownCopy(fm.title, body));
    await write(ogPath.post(fm.slug), await ogImage(fm.title));
  }
  for (const page of pages) {
    const { fm, body, file } = page;
    const context = { imagesDir, file };
    const html = await renderMarkdown(body, context);
    if (fm.cover) await useImage(fm.cover, context);
    await useReferences(html.html, context);
    await write(outFile(routes.staticPage(fm.slug)), staticPage(page, html));
    await write(ogPath.page(fm.slug), await ogImage(fm.title));
  }

  for (const image of [...images].sort()) {
    await mkdir(path.dirname(path.join(options.out, 'images', image)), { recursive: true });
    await cp(path.join(imagesDir, image), path.join(options.out, 'images', image));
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
