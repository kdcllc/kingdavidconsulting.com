import { cp, mkdtemp, readdir, readFile, rm, stat, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { parse } from 'node-html-parser';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { SERVICE_PATHS } from '../../api/src/shared/blogPost';
import { verifyDist } from '../scripts/verify-dist';
import { buildSite, parseBuildArgs } from './build';
import { imageSize } from './markdown';
import { HOME_DESCRIPTION, SERVICE_NAMES } from './templates';

// Counts the calls build.ts makes; renderMarkdown's own calls do not go through the export.
vi.mock('./markdown', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./markdown')>();
  return { ...actual, imageSize: vi.fn(actual.imageSize) };
});

const fixtures = path.join(path.dirname(fileURLToPath(import.meta.url)), '../content/fixtures');
let tmp: string;
let out: string;
let files: string[];

const read = (file: string) => readFile(path.join(out, file), 'utf8');
const html = async (file: string) => parse(await read(file));
const listFiles = async (dir: string) =>
  (await readdir(dir, { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(dir, path.join(entry.parentPath, entry.name)))
    .sort();

beforeAll(async () => {
  tmp = await mkdtemp(path.join(tmpdir(), 'blog-test-'));
  out = path.join(tmp, 'a');
  await buildSite({ content: fixtures, out });
  files = await listFiles(out);
});

afterAll(() => rm(tmp, { recursive: true, force: true }));

describe('fixture build', () => {
  it('writes the expected files', () => {
    expect(files).toEqual(
      expect.arrayContaining([
        'index.html',
        '404.html',
        'rss.xml',
        'sitemap.xml',
        'robots.txt',
        'b.js',
        'styles.css',
        'first-post/index.html',
        'first-post.md',
        'second-post/index.html',
        'second-post.md',
        'page/about/index.html',
        'images/pixel.png',
        'og/first-post.png',
        'og/second-post.png',
        'og/page-about.png',
        'og/home.png',
        'tag/azure/index.html',
        'tag/dotnet/index.html',
        'tags/index.html',
        'archive/index.html',
        'search/index.html',
        'search-index.json',
        'search.js',
        'llms.txt',
      ]),
    );
    expect(files).not.toContain('page/2/index.html');
  });

  it('indexes each post once for search, without code blocks', async () => {
    const docs = JSON.parse(await read('search-index.json')) as { url: string; text: string }[];
    expect(docs.map((doc) => doc.url)).toEqual(['/second-post', '/first-post']);
    expect(docs.map((doc) => doc.text).join(' ')).not.toMatch(/const answer|x = 1/);
  });

  it('gives each search entry the read time its post page shows', async () => {
    const content = path.join(tmp, 'long-content');
    const long = path.join(tmp, 'long');
    await cp(fixtures, content, { recursive: true });
    const source = path.join(content, 'posts', 'first-post.md');
    await writeFile(source, `${await readFile(source, 'utf8')}\n\n${'word '.repeat(500)}\n`);
    await buildSite({ content, out: long });

    const docs = JSON.parse(await readFile(path.join(long, 'search-index.json'), 'utf8')) as { url: string; minutes: number }[];
    for (const doc of docs) {
      const page = parse(await readFile(path.join(long, doc.url.slice(1), 'index.html'), 'utf8'));
      expect(page.querySelector('.meta')?.text, doc.url).toContain(`· ${doc.minutes} min read`);
    }
    // Differing values, so a constant cannot pass.
    expect(Object.fromEntries(docs.map((doc) => [doc.url, doc.minutes]))).toEqual({ '/first-post': 3, '/second-post': 1 });
  });

  it('links posts to their neighbours, topics and breadcrumbs', async () => {
    const [first, second] = [await html('first-post/index.html'), await html('second-post/index.html')];
    const hrefs = (page: typeof first, selector: string) => page.querySelectorAll(selector).map((a) => a.getAttribute('href'));
    expect(hrefs(first, '.more-posts a')).toEqual(['/second-post']);
    expect(hrefs(second, '.more-posts a')).toEqual(['/first-post']);
    expect(first.querySelector('.more-posts a')?.text).toContain('Newer:');
    expect(second.querySelector('.more-posts a')?.text).toContain('Older:');
    expect(hrefs(first, '.crumbs a')).toEqual(['/', '/tag/azure']);
    expect(hrefs(second, '.crumbs a')).toEqual(['/']);
    expect(hrefs(first, '.post-header .chip')).toEqual(['/tag/azure', '/tag/dotnet']);
  });

  it('leaves the draft out of every output', async () => {
    for (const file of files) {
      const text = `${file}\n${await read(file)}`;
      for (const marker of ['hidden-draft', 'Secret unpublished', 'Zanzibar', 'secret-tag']) expect(text, file).not.toContain(marker);
    }
  });

  it('has no inline executable script and only b.js, plus search.js on the search page', async () => {
    for (const file of files.filter((f) => f.endsWith('.html'))) {
      const scripts = (await html(file)).querySelectorAll('script');
      // 404.html has its own beacon assertion below.
      const expected = file === 'search/index.html' ? ['/b.js', '/search.js'] : ['/b.js'];
      if (file !== '404.html') expect(scripts.filter((s) => s.getAttribute('src')).map((s) => s.getAttribute('src'))).toEqual(expected);
      for (const script of scripts.filter((s) => !s.getAttribute('src'))) {
        expect(script.getAttribute('type'), file).toBe('application/ld+json');
      }
    }
  });

  it('gives every page the back link, main-site footer links and copyright, and no mailto', async () => {
    const pages = files.filter((f) => f.endsWith('.html'));
    expect(pages).toEqual(expect.arrayContaining(['index.html', '404.html', 'search/index.html', 'page/about/index.html']));
    for (const file of pages) {
      const page = await html(file);
      const brand = page.querySelectorAll('header a.brand');
      expect(brand, file).toHaveLength(1);
      expect(brand[0]!.getAttribute('href'), file).toBe('https://kingdavidconsulting.com');
      // The accessible name leaves out the decorative arrow.
      brand[0]!.querySelectorAll('[aria-hidden="true"]').forEach((node) => node.remove());
      expect(brand[0]!.text.trim(), file).toBe('Back to main site');

      const footer = page.querySelector('footer.site-footer')!;
      const link = (text: string) =>
        footer
          .querySelectorAll('a')
          .filter((a) => a.text === text)
          .map((a) => a.getAttribute('href'));
      expect(link('About'), file).toEqual(['https://kingdavidconsulting.com/about']);
      expect(link('Contact'), file).toEqual([
        'https://kingdavidconsulting.com/contact?utm_source=blog&utm_medium=referral&utm_campaign=footer',
      ]);
      expect(footer.querySelector('.copyright')?.text, file).toBe('© King David Consulting LLC');

      const mail = page.querySelectorAll('[href]').filter((node) => /^\s*mailto:/i.test(node.getAttribute('href')!));
      expect(mail, file).toEqual([]);
    }
  });

  it('loads the page-view beacon on the home and post pages but not on 404.html', async () => {
    expect((await html('404.html')).querySelectorAll('script[src]')).toHaveLength(0);
    const posts = files.filter((f) => /^(?!(?:page|tag|tags|archive|search)\/)[^/]+\/index\.html$/.test(f));
    expect(posts).toEqual(['first-post/index.html', 'second-post/index.html']);
    for (const file of ['index.html', ...posts]) {
      const page = await html(file);
      expect(page.querySelectorAll('script[src]'), file).toHaveLength(1);
      expect(page.querySelectorAll('script[src="/b.js"]'), file).toHaveLength(1);
    }
  });

  it('keeps one h1 and demotes body headings only when the body has an h1', async () => {
    const first = await html('first-post/index.html');
    expect(first.querySelectorAll('h1').map((h) => h.text)).toEqual(['Fixture post about <agents> & "tools"']);
    expect(first.querySelector('h2#heading')?.text).toBe('Heading');
    expect(first.querySelector('h3#sub')?.text).toBe('Sub');
    expect((await html('second-post/index.html')).querySelector('h2#only-sub-headings')?.text).toBe('Only sub-headings');
  });

  it('escapes interpolated values and drops raw HTML', async () => {
    const page = await read('first-post/index.html');
    expect(page).toContain('<h1>Fixture post about &lt;agents&gt; &amp; &quot;tools&quot;</h1>');
    expect(page).not.toContain('<agents>');
    expect(page).not.toContain('raw html');
  });

  it('renders dates, tags, services, call to action, images and links', async () => {
    const post = await html('first-post/index.html');
    expect(post.querySelectorAll('time').map((t) => t.getAttribute('datetime'))).toEqual(['2026-01-10', '2026-02-01']);
    expect(post.querySelector('.meta')?.text).toContain('1 min read');
    expect(post.querySelectorAll('.post-header .chip').map((chip) => chip.text)).toEqual(['Azure', '.NET']);
    expect(post.querySelector('.related a')?.getAttribute('href')).toBe('https://kingdavidconsulting.com/agent-kit');
    expect(post.querySelector('.cta a')?.getAttribute('href')).toBe(
      'https://kingdavidconsulting.com/contact?utm_source=blog&utm_medium=referral&utm_campaign=first-post',
    );
    const [cover, inline] = post.querySelectorAll('img');
    expect(cover?.attributes).toMatchObject({ width: '40', height: '20', fetchpriority: 'high' });
    expect(cover?.getAttribute('loading')).toBeUndefined();
    expect(inline?.attributes).toMatchObject({ width: '40', height: '20', loading: 'lazy', decoding: 'async' });
    expect(post.querySelector('a[href="https://example.com/docs"]')?.getAttribute('rel')).toBe('noopener');
    expect(post.querySelector('article a[href="https://kingdavidconsulting.com/work"]')?.getAttribute('rel')).toBe('noopener');
    expect(post.querySelector('pre')?.getAttribute('style')).toContain('background-color:#24292e');
  });

  it('sets the head of each page, with no trailing slash on canonicals', async () => {
    const cases = [
      ['index.html', 'https://tech.kingdavidconsulting.com/', 'og/home.png'],
      ['first-post/index.html', 'https://tech.kingdavidconsulting.com/first-post', 'og/first-post.png'],
      ['page/about/index.html', 'https://tech.kingdavidconsulting.com/page/about', 'og/page-about.png'],
    ] as const;
    for (const [file, canonical, image] of cases) {
      const page = await html(file);
      expect(page.querySelector('html')?.getAttribute('lang')).toBe('en');
      expect(page.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(canonical);
      expect(page.querySelector('meta[property="og:image"]')?.getAttribute('content')).toBe(
        `https://tech.kingdavidconsulting.com/${image}`,
      );
      expect(page.querySelector('link[type="application/rss+xml"]')?.getAttribute('href')).toBe('/rss.xml');
    }
    const about = await html('page/about/index.html');
    expect(about.querySelectorAll('time')).toHaveLength(0);
    expect(about.querySelector('.related')).not.toBeNull();
  });

  it('lists posts newest first on the home page', async () => {
    const home = await html('index.html');
    expect(home.querySelectorAll('.card.hero')).toHaveLength(1);
    expect(home.querySelector('.card.hero a')?.getAttribute('href')).toBe('/second-post');
    expect(home.querySelectorAll('.card-title a').map((a) => a.getAttribute('href'))).toEqual(['/second-post', '/first-post']);
    expect(home.querySelector('meta[name="description"]')?.getAttribute('content')).toBe(HOME_DESCRIPTION);
    expect(HOME_DESCRIPTION.length).toBeGreaterThanOrEqual(50);
    expect(HOME_DESCRIPTION.length).toBeLessThanOrEqual(160);
  });

  it('carries the JSON-LD fields', async () => {
    const ld = async (file: string) =>
      (await html(file))
        .querySelectorAll('script[type="application/ld+json"]')
        .map((s) => JSON.parse(s.rawText) as Record<string, unknown>);
    const [posting, crumbs] = await ld('first-post/index.html');
    expect(posting).toMatchObject({
      '@type': 'BlogPosting',
      headline: 'Fixture post about <agents> & "tools"',
      datePublished: '2026-01-10',
      dateModified: '2026-02-01',
      author: { '@type': 'Organization', '@id': 'https://kingdavidconsulting.com/#organization' },
      publisher: { '@type': 'Organization', name: 'King David Consulting', url: 'https://kingdavidconsulting.com' },
      image: ['https://tech.kingdavidconsulting.com/images/pixel.png', 'https://tech.kingdavidconsulting.com/og/first-post.png'],
      mainEntityOfPage: 'https://tech.kingdavidconsulting.com/first-post',
      keywords: 'Azure, .NET',
    });
    expect(posting).toHaveProperty('description');
    expect(crumbs?.['@type']).toBe('BreadcrumbList');
    expect((await ld('index.html'))[0]?.['@type']).toBe('Blog');
  });

  it('writes RSS, sitemap, robots and Markdown copies', async () => {
    const feed = await read('rss.xml');
    expect(feed).toContain('<rss version="2.0"');
    expect(feed).toContain('<link>https://tech.kingdavidconsulting.com/second-post</link>');
    expect(feed).toContain('<pubDate>Thu, 05 Mar 2026 00:00:00 GMT</pubDate>');
    expect(feed.indexOf('second-post')).toBeLessThan(feed.indexOf('first-post'));
    const map = await read('sitemap.xml');
    const locs = [...map.matchAll(/<url><loc>([^<]*)<\/loc>/g)].map((m) => m[1]!.replace('https://tech.kingdavidconsulting.com', ''));
    expect(locs.sort()).toEqual(['/', '/archive', '/first-post', '/page/about', '/second-post', '/tag/azure', '/tag/dotnet', '/tags']);
    expect(map).toContain('<loc>https://tech.kingdavidconsulting.com/tags</loc><lastmod>2026-03-05</lastmod>');
    expect(map).toContain('<loc>https://tech.kingdavidconsulting.com/tag/azure</loc><lastmod>2026-02-01</lastmod>');
    expect(map).toContain('<loc>https://tech.kingdavidconsulting.com/first-post</loc><lastmod>2026-02-01</lastmod>');
    expect(map).toContain('<loc>https://tech.kingdavidconsulting.com/page/about</loc><lastmod>2026-01-01</lastmod>');
    expect(await read('robots.txt')).toBe(
      'User-agent: *\nContent-Signal: search=yes, ai-input=yes, ai-train=yes\nAllow: /\n\nSitemap: https://tech.kingdavidconsulting.com/sitemap.xml\n',
    );
    const copy = await read('first-post.md');
    expect(copy.startsWith('# Fixture post about <agents> & "tools"\n\n## Heading\n')).toBe(true);
    expect(copy).not.toContain('datePublished');
  });

  it('writes 1200x630 share images under 200 KiB and a small beacon', async () => {
    for (const file of files.filter((f) => f.startsWith('og/'))) {
      expect(await sharp(path.join(out, file)).metadata()).toMatchObject({ width: 1200, height: 630 });
      expect((await stat(path.join(out, file))).size).toBeLessThan(200 * 1024);
    }
    expect(gzipSync(await readFile(path.join(out, 'b.js'))).length).toBeLessThanOrEqual(2048);
  });

  it('is deterministic', async () => {
    const second = path.join(tmp, 'b');
    await buildSite({ content: fixtures, out: second });
    expect(await listFiles(second)).toEqual(files);
    for (const file of files) {
      expect((await readFile(path.join(second, file))).equals(await readFile(path.join(out, file))), file).toBe(true);
    }
  });
});

describe('a build with more than one page of posts', () => {
  it('paginates home and tag pages, lists them in the sitemap and passes verify-dist', async () => {
    const content = path.join(tmp, 'many');
    const dist = path.join(tmp, 'many-dist');
    await mkdir(path.join(content, 'posts'), { recursive: true });
    await cp(path.join(fixtures, 'pages'), path.join(content, 'pages'), { recursive: true });
    for (let n = 1; n <= 13; n += 1) {
      const id = String(n).padStart(2, '0');
      await writeFile(
        path.join(content, 'posts', `post-${id}.md`),
        `---\ntitle: "Generated post ${id}"\ndescription: "Generated post number ${id}, used to check the listing pagination."\nslug: "post-${id}"\ndatePublished: "2026-01-${id}"\ntags: ["Azure"]\nrelatedServices: ["/agent-kit"]\n---\n\nBody.\n`,
      );
    }
    await buildSite({ content, out: dist });

    const cards = async (file: string) =>
      parse(await readFile(path.join(dist, file), 'utf8'))
        .querySelectorAll('.card-title a')
        .map((a) => a.getAttribute('href'));
    expect(await cards('index.html')).toHaveLength(12);
    expect(await cards('page/2/index.html')).toEqual(['/post-01']);
    expect(await cards('tag/azure/page/2/index.html')).toEqual(['/post-01']);
    const map = await readFile(path.join(dist, 'sitemap.xml'), 'utf8');
    for (const [route, date] of [
      ['/page/2', '2026-01-01'],
      ['/tag/azure/page/2', '2026-01-01'],
      ['/tag/azure', '2026-01-13'],
      ['/archive', '2026-01-13'],
    ]) {
      expect(map.split(`<loc>https://tech.kingdavidconsulting.com${route}</loc><lastmod>${date}</lastmod>`), route).toHaveLength(2);
    }
    expect(map).not.toContain('/search</loc>');
    expect((await verifyDist(dist)).failures).toEqual([]);
  });
});

describe('published images and Markdown copies', () => {
  const post = (slug: string, body: string, extra = '') =>
    `---\ntitle: "Title ${slug}"\ndescription: "${'d'.repeat(60)}"\nslug: "${slug}"\ndatePublished: "2026-01-01"\ntags: ["Azure"]\nrelatedServices: ["/agent-kit"]\n${extra}---\n\n${body}`;
  const fenced = '```sh\n# a shell comment\n```';
  let dist: string;
  /** The files each `imageSize` call for the cover came from, taken before mocks are cleared. */
  let coverReads: string[];

  /** The lines that start `# ` outside code fences. */
  const h1Lines = (markdown: string) => {
    let open = false;
    return markdown.split('\n').filter((line) => {
      if (line.startsWith('```')) open = !open;
      return !open && line.startsWith('# ');
    });
  };

  beforeAll(async () => {
    const content = path.join(tmp, 'images-content');
    dist = path.join(tmp, 'images-dist');
    for (const dir of ['posts', 'pages', 'images/nested']) await mkdir(path.join(content, dir), { recursive: true });
    const pixel = path.join(fixtures, 'images', 'pixel.png');
    for (const name of ['cover', 'inline', 'nested/with space', 'linked', 'page', 'draft-inline', 'draft-cover', 'unused']) {
      await cp(pixel, path.join(content, 'images', `${name}.png`));
    }
    const files = {
      'posts/shown.md': post(
        'shown',
        `# Lead\n\n## Sub\n\n${fenced}\n\n![a](/images/inline.png?v=1)\n\n![b](</images/nested/with space.png>)\n\n[full size](/images/linked.png)\n\nSetext\n===\n`,
        'cover: "/images/cover.png"\ncoverAlt: "x"\n',
      ),
      'posts/plain.md': post('plain', `## Only sub\n\n${fenced}\n`),
      'posts/hidden.md': post(
        'hidden',
        '![d](/images/draft-inline.png)\n\n![m](/images/no-such.png)\n',
        'draft: true\ncover: "/images/draft-cover.png"\ncoverAlt: "x"\n',
      ),
      'pages/extra.md': post('extra', '![p](/images/page.png)\n'),
    };
    for (const [name, text] of Object.entries(files)) await writeFile(path.join(content, name), text);
    await writeFile(path.join(content, 'images', 'sheet.pdf'), 'not an image');
    await writeFile(
      path.join(content, 'posts', 'linking.md'),
      post(
        'linking',
        '[sheet](/images/sheet.pdf?v=1)\n\nLead[^n]\n\n[^n]: Note.\n\n    ## Noted\n\n# Top\n',
        'cover: "/images/cover.png"\ncoverAlt: "x"\n',
      ),
    );
    vi.mocked(imageSize).mockClear();
    await buildSite({ content, out: dist });
    const covers = vi.mocked(imageSize).mock.calls.filter(([src]) => src === '/images/cover.png');
    coverReads = covers.map(([, { file }]) => path.basename(file)).sort();
  });

  it('measures each cover once per post that has it', () => {
    expect(coverReads).toEqual(['linking.md', 'shown.md']);
  });

  it('copies a linked file under /images/ that is not an image', async () => {
    expect(await readFile(path.join(dist, 'images', 'sheet.pdf'), 'utf8')).toBe('not an image');
  });

  it('parses the Markdown copy with GFM, so a heading inside a footnote moves down too', async () => {
    const copy = await readFile(path.join(dist, 'linking.md'), 'utf8');
    expect(copy).toContain('\n    ### Noted\n');
    expect(copy).toContain('\n## Top\n');
  });

  it('copies exactly the images published posts and pages reference, never a draft-only one', async () => {
    expect(await listFiles(path.join(dist, 'images'))).toEqual([
      'cover.png',
      'inline.png',
      'linked.png',
      'nested/with space.png',
      'page.png',
      'sheet.pdf',
    ]);
  });

  it('gives a body that starts with an h1 a copy with one h1, keeping the heading hierarchy', async () => {
    const copy = await readFile(path.join(dist, 'shown.md'), 'utf8');
    expect(h1Lines(copy)).toEqual(['# Title shown']);
    expect(copy).toContain('\n\n## Lead\n\n### Sub\n');
    expect(copy).toContain('\n## Setext\n');
    expect(copy).toContain(fenced);
  });

  it('gives a body without an h1 the title h1 and leaves the body as written', async () => {
    const copy = await readFile(path.join(dist, 'plain.md'), 'utf8');
    expect(copy.startsWith(`# Title plain\n\n`)).toBe(true);
    expect(h1Lines(copy)).toEqual(['# Title plain']);
    expect(copy).toContain(`## Only sub\n\n${fenced}`);
  });
});

describe('failures', () => {
  const frontmatter = (slug: string, extra = '') =>
    `---\ntitle: "T"\ndescription: "${'d'.repeat(60)}"\nslug: "${slug}"\ndatePublished: "2026-01-01"\nrelatedServices: ["/agent-kit"]\n${extra}---\n\n`;
  const buildWith = async (name: string, text: string) => {
    const content = await mkdtemp(path.join(tmp, 'content-'));
    await mkdir(path.join(content, 'posts'));
    await writeFile(path.join(content, 'posts', name), text);
    return buildSite({ content, out: path.join(tmp, 'failed') });
  };

  it('reports a validation error by file and field', async () => {
    await expect(buildWith('bad.md', frontmatter('bad').replace('2026-01-01', 'soon'))).rejects.toThrow(
      /bad\.md: datePublished: must be a real YYYY-MM-DD date/,
    );
  });

  it('reports a parse failure', async () => {
    await expect(buildWith('bad.md', 'no frontmatter')).rejects.toThrow(/bad\.md: frontmatter: line 1/);
  });

  it('reports a slug that differs from the file name', async () => {
    await expect(buildWith('one.md', frontmatter('two'))).rejects.toThrow(/one\.md: slug: must equal the file name/);
  });

  it.each(['/images/none.png', '/images/../secret.png', 'https://example.com/a.png'])('fails on the image %s', async (src) => {
    await expect(buildWith('img.md', `${frontmatter('img')}![x](${src})\n`)).rejects.toThrow(/img\.md: image: cannot read/);
  });

  it('fails on a link to a missing image, naming the post and the path', async () => {
    await expect(buildWith('link.md', `${frontmatter('link')}[x](/images/gone.png)\n`)).rejects.toThrow(
      /link\.md: image: cannot read \/images\/gone\.png/,
    );
  });

  it('refuses to copy an existing file from outside /images/', async () => {
    const content = await mkdtemp(path.join(tmp, 'content-'));
    await mkdir(path.join(content, 'posts'));
    await mkdir(path.join(content, 'images'));
    await writeFile(path.join(content, 'secret.txt'), 'secret');
    await writeFile(path.join(content, 'posts', 't.md'), `${frontmatter('t')}[x](/images/..%2Fsecret.txt)\n`);
    await expect(buildSite({ content, out: path.join(tmp, 'traversal') })).rejects.toThrow(/t\.md: image: cannot read/);
  });

  it.each(['/images/gone.pdf', '/images/'])('fails on a link to the absent file %s', async (href) => {
    await expect(buildWith('file.md', `${frontmatter('file')}[x](${href})\n`)).rejects.toThrow(/file\.md: image: cannot read/);
  });

  it('still size-checks a link to a file with an image extension', async () => {
    const content = await mkdtemp(path.join(tmp, 'content-'));
    await mkdir(path.join(content, 'posts'));
    await mkdir(path.join(content, 'images'));
    await writeFile(path.join(content, 'images', 'broken.PNG'), 'not an image');
    await writeFile(path.join(content, 'posts', 'b.md'), `${frontmatter('b')}[x](/images/broken.PNG)\n`);
    await expect(buildSite({ content, out: path.join(tmp, 'broken') })).rejects.toThrow(/b\.md: image: cannot read/);
  });

  it('fails on a missing cover', async () => {
    await expect(buildWith('c.md', frontmatter('c', 'cover: "/images/none.png"\ncoverAlt: "x"\n'))).rejects.toThrow(/image: cannot read/);
  });

  it('fails on a slug that claims another share image', async () => {
    await expect(buildWith('home.md', frontmatter('home'))).rejects.toThrow(/reserved/);
  });

  it('fails on a post slug reserved for a generated page', async () => {
    await expect(buildWith('tags.md', frontmatter('tags'))).rejects.toThrow('slug: "tags" is reserved for a generated page');
  });

  it('fails on a static page slug that is all digits', async () => {
    const content = await mkdtemp(path.join(tmp, 'content-'));
    await mkdir(path.join(content, 'posts'));
    await mkdir(path.join(content, 'pages'));
    await writeFile(path.join(content, 'posts', 'one.md'), frontmatter('one'));
    await writeFile(path.join(content, 'pages', '2.md'), frontmatter('2'));
    await expect(buildSite({ content, out: path.join(tmp, 'numeric') })).rejects.toThrow('slug: "2" would clash with /page/<n> pagination');
    await expect(stat(path.join(tmp, 'numeric'))).rejects.toThrow();
  });

  it('fails on a missing content directory and refuses to empty the sources', async () => {
    await expect(buildSite({ content: path.join(tmp, 'absent'), out: path.join(tmp, 'x') })).rejects.toThrow(/directory not found/);
    await expect(buildSite({ content: fixtures, out: path.dirname(fixtures) })).rejects.toThrow(/would delete/);
  });
});

describe('options and names', () => {
  const repo = path.resolve(fixtures, '../../..');

  it('resolves relative paths against the repo root', () => {
    expect(parseBuildArgs([])).toEqual({ content: path.join(repo, 'blog/content'), out: path.join(repo, 'blog/dist') });
    expect(parseBuildArgs(['--content', 'blog/content/fixtures', '--out', '/tmp/x'])).toEqual({ content: fixtures, out: '/tmp/x' });
  });

  it('names every service path', () => {
    expect(Object.keys(SERVICE_NAMES).sort()).toEqual([...SERVICE_PATHS].sort());
  });
});
