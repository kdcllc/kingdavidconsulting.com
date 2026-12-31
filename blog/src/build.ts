import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { build as esbuild } from 'esbuild';
import { BuildError, loadContent, type Entry } from './content';
import { robots, rss, sitemap } from './feeds';
import { BLOG_NAME } from './jsonld';
import { ogImage } from './og';
import { imageSize, renderMarkdown } from './markdown';
import { homePage, notFoundPage, ogPath, postPage, staticPage, type Cover } from './templates';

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

async function beaconScript(): Promise<Uint8Array> {
  const result = await esbuild({
    entryPoints: [path.join(BLOG_DIR, 'src/beacon.ts')],
    bundle: true,
    format: 'iife',
    minify: true,
    write: false,
  });
  return result.outputFiles[0]!.contents;
}

export async function buildSite(options: BuildOptions): Promise<void> {
  assertSafeOut(options);
  const { posts, pages, imagesDir } = await loadContent(options.content);
  assertImageNames(posts, pages);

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

  for (const post of posts) {
    const { fm, body, file } = post;
    const context = { imagesDir, file };
    const cover: Cover | undefined = fm.cover
      ? { src: fm.cover, alt: fm.coverAlt ?? '', ...(await imageSize(fm.cover, context)) }
      : undefined;
    await write(`${fm.slug}/index.html`, postPage(post, await renderMarkdown(body, context), cover));
    await write(`${fm.slug}.md`, `# ${fm.title}\n\n${body}`);
    await write(ogPath.post(fm.slug), await ogImage(fm.title));
  }
  for (const page of pages) {
    const { fm, body, file } = page;
    await write(`page/${fm.slug}/index.html`, staticPage(page, await renderMarkdown(body, { imagesDir, file })));
    await write(ogPath.page(fm.slug), await ogImage(fm.title));
  }

  await write('index.html', homePage(posts));
  await write(ogPath.home, await ogImage(BLOG_NAME));
  await write('404.html', notFoundPage());
  await write('rss.xml', rss(posts));
  await write('sitemap.xml', sitemap(posts, pages));
  await write('robots.txt', robots());
  await write('b.js', await beaconScript());
}
