// Builds the real blog/content with the build CLI, gates it with the verify-dist CLI, then checks
// what a visitor and a crawler would get. Local only: nothing here touches the network.
import { spawnSync } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'node-html-parser';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { canonicalFor, parsePost, SERVICE_PATHS, SITE_ORIGIN, type PostFrontmatter } from '../../api/src/shared/blogPost';
import { RSS_LIMIT } from '../src/feeds';

const BLOG_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const run = (script: string, args: string[]) =>
  spawnSync(process.execPath, ['--import', 'tsx', path.join(BLOG_DIR, 'scripts', script), ...args], {
    cwd: BLOG_DIR,
    encoding: 'utf8',
  });

let dist: string;
let files: Map<string, Buffer>;
let posts: string[];
let published: PostFrontmatter[]; // read from the Markdown files: non-draft, newest first, then by slug

const read = (file: string): string => files.get(file)?.toString('utf8') ?? '';

beforeAll(async () => {
  dist = await mkdtemp(path.join(tmpdir(), 'blog-dist-'));
  const build = run('build.ts', ['--out', dist]);
  expect(build.status, build.stderr).toBe(0);

  const entries = await readdir(dist, { recursive: true, withFileTypes: true });
  const names = entries.filter((e) => e.isFile()).map((e) => path.join(e.parentPath, e.name));
  files = new Map(
    await Promise.all(names.map(async (n) => [path.relative(dist, n).split(path.sep).join('/'), await readFile(n)] as const)),
  );
  posts = [...files.keys()].filter((f) => /^(?!(?:page|tag|tags|archive|search)\/)[^/]+\/index\.html$/.test(f));

  const postDir = path.join(BLOG_DIR, 'content', 'posts');
  const sources = (await readdir(postDir)).filter((name) => name.endsWith('.md'));
  const frontmatter = await Promise.all(
    sources.map(async (name) => {
      const parsed = parsePost(await readFile(path.join(postDir, name), 'utf8'));
      if (!parsed.ok) throw new Error(`${name}: ${parsed.error}`);
      return parsed.data as unknown as PostFrontmatter;
    }),
  );
  const order = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
  published = frontmatter.filter((fm) => !fm.draft).sort((a, b) => order(b.datePublished, a.datePublished) || order(a.slug, b.slug));
}, 180_000);

afterAll(async () => {
  await rm(dist, { recursive: true, force: true });
});

describe('the real blog content', () => {
  it('passes every verify-dist gate', () => {
    const result = run('verify-dist.ts', ['--dist', dist]);
    expect(result.stderr).toBe('');
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('verify-dist: ok');
  });

  it('has one page for every published post, the sponsor page and no about page', () => {
    expect(published.length).toBeGreaterThan(0);
    expect([...posts].sort()).toEqual(published.map((fm) => `${fm.slug}/index.html`).sort());
    expect(files.has('page/about/index.html')).toBe(false);
    expect(files.has('page/sponsor/index.html')).toBe(true);
  });

  it('has no mailto: link in any text file', () => {
    const text = [...files.keys()].filter((file) => /\.(html|md|txt|xml|json|webmanifest)$/.test(file));
    expect(text.length).toBeGreaterThan(posts.length);
    expect(text.filter((file) => /mailto:/i.test(read(file)))).toEqual([]);
  });

  it('lists the newest published posts in the RSS feed, up to its limit', () => {
    const links = [...read('rss.xml').matchAll(/<item>[\s\S]*?<link>([^<]+)<\/link>/g)].map((match) => match[1]);
    expect(links).toEqual(published.slice(0, RSS_LIMIT).map((fm) => canonicalFor('post', fm.slug)));
  });

  it('gives every post a BlogPosting headline equal to its h1 and a service link', () => {
    for (const file of posts) {
      const root = parse(read(file));
      const h1 = root.querySelector('h1')?.text.trim();
      const headlines = root
        .querySelectorAll('script[type="application/ld+json"]')
        .flatMap((s) => {
          const data = JSON.parse(s.rawText) as Record<string, unknown>;
          return (Array.isArray(data['@graph']) ? data['@graph'] : [data]) as Record<string, unknown>[];
        })
        .filter((node) => node['@type'] === 'BlogPosting')
        .map((node) => node.headline);
      expect(h1, file).toBeTruthy();
      expect(headlines, file).toEqual([h1]);

      const hrefs = root.querySelectorAll('a').map((a) => (a.getAttribute('href') ?? '').split(/[?#]/)[0]);
      expect(
        hrefs.some((href) => SERVICE_PATHS.some((p) => href === SITE_ORIGIN + p)),
        `${file} links to a service page`,
      ).toBe(true);
    }
  });

  it('refers to Hashnode in no file', () => {
    expect(files.size).toBeGreaterThan(posts.length);
    // A whole-host match (also after an encoded slash or before a sentence's full stop), not a substring one.
    const hashnodeHost = /(?:^|[^a-z0-9.-]|%2f)(?:[a-z0-9-]+\.)*(?:cdn\.hashnode\.com|hashnode\.dev)(?![a-z0-9-]|\.[a-z0-9])/i;
    const offenders = [...files].filter(([, data]) => hashnodeHost.test(data.toString('latin1')));
    expect(offenders.map(([name]) => name)).toEqual([]);
  });
});
