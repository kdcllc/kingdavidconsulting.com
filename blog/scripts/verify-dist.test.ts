import { execFile } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { gzipSync } from 'node:zlib';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildSite } from '../src/build';
import { parseVerifyArgs, verifyDist } from './verify-dist';

const blogDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fixtures = path.join(blogDir, 'content/fixtures');
const origin = 'https://tech.kingdavidconsulting.com';
const post = 'first-post/index.html';
const about = 'page/about/index.html';

let tmp: string;
let built: string;
let copies = 0;

beforeAll(async () => {
  tmp = await mkdtemp(path.join(tmpdir(), 'blog-verify-'));
  built = path.join(tmp, 'built');
  await buildSite({ content: fixtures, out: built });
});

afterAll(() => rm(tmp, { recursive: true, force: true }));

async function copyDist(): Promise<string> {
  const dist = path.join(tmp, `copy-${(copies += 1)}`);
  await cp(built, dist, { recursive: true });
  return dist;
}

/** Replaces in one file of a fresh copy and returns the failures. */
async function failuresAfter(file: string, search: string | RegExp, replacement: string): Promise<string[]> {
  const dist = await copyDist();
  const target = path.join(dist, file);
  const before = await readFile(target, 'utf8');
  const after = before.replace(search, () => replacement);
  expect(after, `${file} did not contain ${String(search)}`).not.toBe(before);
  await writeFile(target, after);
  return (await verifyDist(dist)).failures;
}

async function failuresWithout(file: string): Promise<string[]> {
  const dist = await copyDist();
  await rm(path.join(dist, file));
  return (await verifyDist(dist)).failures;
}

const fail = (file: string, message: string) => `verify-dist: ${file}: ${message}`;
const inBody = (markup: string) => [/<\/main>/, `${markup}</main>`] as const;
const words = (count: number) => Array.from({ length: count }, () => 'word').join(' ');

/** Incompressible script whose gzip size is exactly `size`. */
function scriptOfGzipSize(size: number): Buffer {
  const noise = randomBytes(size);
  for (let length = size - 100; length <= size; length += 1) {
    const data = noise.subarray(0, length);
    if (gzipSync(data).length === size) return data;
  }
  throw new Error(`no script of gzip size ${size}`);
}

describe('verifyDist on a fixture build', () => {
  it('passes', async () => {
    expect(await verifyDist(built)).toEqual({ failures: [], pages: 9 });
  });

  it('1: requires exactly one h1', async () => {
    expect(await failuresAfter(post, ...inBody('<h1>Again</h1>'))).toEqual([fail(post, 'expected exactly one <h1>, found 2')]);
    expect(await failuresAfter(post, /<h1>.*<\/h1>/, '')).toEqual([fail(post, 'expected exactly one <h1>, found 0')]);
  });

  it('1: allows 20 words in the h1 and not 21', async () => {
    expect(await failuresAfter(post, /<h1>.*<\/h1>/, `<h1>${words(20)}</h1>`)).toEqual([]);
    expect(await failuresAfter(post, /<h1>.*<\/h1>/, `<h1>${words(21)}</h1>`)).toEqual([fail(post, '<h1> has 21 words, at most 20')]);
  });

  it('2: requires exactly one canonical', async () => {
    expect(await failuresAfter(post, /<link rel="canonical"[^>]*>/, '')).toEqual([
      fail(post, 'expected exactly one canonical link, found 0'),
    ]);
  });

  it('2: rejects a page canonical that drops /page/', async () => {
    const failures = await failuresAfter(about, `rel="canonical" href="${origin}/page/about"`, `rel="canonical" href="${origin}/about"`);
    expect(failures).toEqual([fail(about, `canonical is "${origin}/about", expected "${origin}/page/about"`)]);
  });

  it('2: rejects a relative canonical', async () => {
    const failures = await failuresAfter(post, `rel="canonical" href="${origin}/first-post"`, 'rel="canonical" href="/first-post"');
    expect(failures).toEqual([fail(post, `canonical is "/first-post", expected "${origin}/first-post"`)]);
  });

  it('3: bounds the title and the meta description', async () => {
    const title = (length: number) => failuresAfter(post, /<title>.*<\/title>/, `<title>${'t'.repeat(length)}</title>`);
    expect(await title(65)).toEqual([]);
    expect(await title(66)).toEqual([fail(post, '<title> has 66 characters, at most 65')]);

    const description = (length: number) =>
      failuresAfter(post, /<meta name="description" content="[^"]*">/, `<meta name="description" content="${'d'.repeat(length)}">`);
    expect(await description(50)).toEqual([]);
    expect(await description(160)).toEqual([]);
    expect(await description(49)).toEqual([fail(post, 'meta description has 49 characters, expected 50-160')]);
    expect(await description(161)).toEqual([fail(post, 'meta description has 161 characters, expected 50-160')]);
  });

  it('4: requires og:image to exist in dist', async () => {
    expect(await failuresAfter(post, /<meta property="og:image" content="[^"]*">/, '')).toEqual([fail(post, 'missing og:image')]);
    expect(await failuresWithout('og/first-post.png')).toEqual([
      fail(post, `og:image "${origin}/og/first-post.png" is not a file in dist`),
    ]);
    expect(await failuresAfter(post, `property="og:image" content="${origin}/`, 'property="og:image" content="/')).toEqual([]);
  });

  it('4: requires og:image on the blog origin', async () => {
    const onOrigin = (host: string) =>
      failuresAfter(post, `property="og:image" content="${origin}/`, `property="og:image" content="${host}/`);
    for (const host of ['https://example.com', '//example.com']) {
      expect(await onOrigin(host)).toEqual([fail(post, `og:image "${host}/og/first-post.png" is not on ${origin}`)]);
    }
    expect(await onOrigin('')).toEqual([]);
  });

  it('5: requires a service link and BlogPosting JSON-LD on posts', async () => {
    const dist = await copyDist();
    const file = path.join(dist, post);
    const html = await readFile(file, 'utf8');
    await writeFile(file, html.replaceAll('href="https://kingdavidconsulting.com/', 'href="https://example.com/'));
    expect((await verifyDist(dist)).failures).toEqual([fail(post, 'no link to a service page')]);

    expect(await failuresAfter(post, '"BlogPosting"', '"Article"')).toEqual([fail(post, 'no BlogPosting JSON-LD that parses')]);
    expect(await failuresAfter(post, '"BlogPosting"', '"BlogPosting",,')).toEqual([fail(post, 'no BlogPosting JSON-LD that parses')]);
  });

  it('6: rejects an inline script, also on 404.html and inside pre', async () => {
    const inline = '<script>alert(1)</script>';
    expect(await failuresAfter(post, ...inBody(inline))).toEqual([fail(post, 'inline script')]);
    expect(await failuresAfter(post, ...inBody(`<pre>${inline}</pre>`))).toEqual([fail(post, 'inline script')]);
    expect(await failuresAfter('404.html', ...inBody(inline))).toEqual([fail('404.html', 'inline script')]);
  });

  it('7: allows 4096 gzip bytes of JavaScript and not 4097', async () => {
    const run = async (size: number) => {
      const dist = await copyDist();
      await writeFile(path.join(dist, 'b.js'), scriptOfGzipSize(size));
      // The search page adds its own script; its budget has a separate test.
      const search = path.join(dist, 'search/index.html');
      await writeFile(search, (await readFile(search, 'utf8')).replace('<script src="/search.js" defer></script>', ''));
      return (await verifyDist(dist)).failures;
    };
    expect(await run(4096)).toEqual([]);
    const others = ['archive', 'search', 'second-post', 'tag/azure', 'tag/dotnet', 'tags'].map((dir) => `${dir}/index.html`);
    const pages = [post, about, 'index.html', ...others].sort();
    expect(await run(4097)).toEqual(pages.map((file) => fail(file, 'JavaScript is 4097 gzip bytes, at most 4096')));
  });

  it('7: rejects a local script that is not in dist', async () => {
    expect(await failuresAfter(post, 'src="/b.js"', 'src="/gone.js"')).toEqual([fail(post, 'script "/gone.js" is not a file in dist')]);
  });

  it.each([
    ['width', '<img src="/x.png" height="1" alt="x">'],
    ['height', '<img src="/x.png" width="1" alt="x">'],
    ['alt', '<img src="/x.png" width="1" height="1" alt="">'],
  ])('8: requires img %s', async (name, img) => {
    expect(await failuresAfter(post, ...inBody(img))).toEqual([fail(post, `<img src="/x.png"> is missing ${name}`)]);
  });

  it.each(['cdn.hashnode.com', 'hashnode.dev'])('9: rejects %s in html, md and xml', async (host) => {
    expect(await failuresAfter(post, ...inBody(`<p>${host}</p>`))).toEqual([fail(post, `contains ${host}`)]);
    expect(await failuresAfter('first-post.md', /^# /, `# ${host} `)).toEqual([fail('first-post.md', `contains ${host}`)]);
    expect(await failuresAfter('rss.xml', '<language>en', `<language>${host}`)).toEqual([fail('rss.xml', `contains ${host}`)]);
  });

  it.each(['cdn.hashnode.com', 'hashnode.dev'])('9: rejects %s on 404.html', async (host) => {
    expect(await failuresAfter('404.html', ...inBody(`<p>${host}</p>`))).toEqual([fail('404.html', `contains ${host}`)]);
    expect(await failuresAfter('404.html', ...inBody('<p>example.com</p>'))).toEqual([]);
  });

  it('site: requires each page in the sitemap exactly once', async () => {
    const entry = /<url><loc>[^<]*\/page\/about<\/loc>.*?<\/url>/;
    expect(await failuresAfter('sitemap.xml', entry, '')).toEqual([fail('sitemap.xml', `lists ${origin}/page/about 0 times, expected 1`)]);
    const twice = `<url><loc>${origin}/page/about</loc></url></urlset>`;
    expect(await failuresAfter('sitemap.xml', '</urlset>', twice)).toEqual([
      fail('sitemap.xml', `lists ${origin}/page/about 2 times, expected 1`),
    ]);
  });

  it.each([
    ['a mismatched tag', '</channel>', '</chanel>'],
    ['a bare ampersand', '<language>en', '<language>a & b'],
    ['a truncated document', '</rss>', ''],
    ['a second root', '</rss>', '</rss><rss></rss>'],
  ])('site: rejects rss.xml with %s', async (_name, search, replacement) => {
    expect(await failuresAfter('rss.xml', search, replacement)).toEqual([fail('rss.xml', 'does not parse as XML')]);
  });

  it('site: requires the robots sitemap line', async () => {
    expect(await failuresAfter('robots.txt', 'Sitemap:', '# Sitemap:')).toEqual([
      fail('robots.txt', `missing line "Sitemap: ${origin}/sitemap.xml"`),
    ]);
  });

  it('site: requires the markdown sibling of each post', async () => {
    expect(await failuresWithout('first-post.md')).toEqual([fail(post, 'missing sibling first-post.md')]);
  });

  it.each(['sitemap.xml', 'rss.xml', 'robots.txt'])('site: requires %s', async (file) => {
    // Every page links to the feed, so removing it also breaks those links.
    const failures = (await failuresWithout(file)).filter((failure) => !failure.includes('link "/rss.xml"'));
    expect(failures).toEqual([fail(file, 'missing')]);
  });

  const loc = (route: string) => `<url><loc>${origin}${route}</loc></url></urlset>`;

  it('noindex: a noindex page must not be in the sitemap', async () => {
    expect(await failuresAfter('sitemap.xml', '</urlset>', loc('/search'))).toEqual([
      fail('sitemap.xml', `lists ${origin}/search, which is noindex`),
    ]);
    expect(await failuresAfter(about, /<meta name="robots" content="[^"]*">/, '<meta name="robots" content="noindex">')).toEqual([
      fail('sitemap.xml', `lists ${origin}/page/about, which is noindex`),
    ]);
  });

  it('sitemap: every loc has an HTML file', async () => {
    expect(await failuresAfter('sitemap.xml', '</urlset>', loc('/nowhere'))).toEqual([
      fail('sitemap.xml', `lists ${origin}/nowhere, which has no HTML file`),
    ]);
  });

  it.each([
    ['<title>', /<title>[^<]*<\/title>/, /<title>([^<]*)<\/title>/],
    ['meta description', /<meta name="description" content="[^"]*">/, /<meta name="description" content="([^"]*)">/],
  ])('unique: reports a duplicate %s once', async (label, element, value) => {
    const other = await readFile(path.join(built, 'second-post/index.html'), 'utf8');
    expect(await failuresAfter(about, element, element.exec(other)![0])).toEqual([
      fail(about, `duplicate ${label} "${value.exec(other)![1]}", also on second-post/index.html`),
    ]);
  });

  it.each([post, '404.html'])('links: rejects a broken root-relative link on %s', async (file) => {
    expect(await failuresAfter(file, ...inBody('<a href="/gone?x=1#top">x</a>'))).toEqual([
      fail(file, 'link "/gone?x=1#top" is not a file in dist'),
    ]);
  });

  it('links: checks prev and next, and accepts files, folders, queries and fragments', async () => {
    expect(await failuresAfter(post, ...inBody(`<link rel="next" href="${origin}/page/9">`))).toEqual([
      fail(post, 'link "/page/9" is not a file in dist'),
    ]);
    const valid = ['/', '/rss.xml', '/first-post.md', '/search?q=azure', '/tags#main', '#main', '//example.com/x'];
    expect(await failuresAfter(post, ...inBody(valid.map((href) => `<a href="${href}">x</a>`).join('')))).toEqual([]);
  });

  it.each([
    ['max-image-preview:large', 'max-image-preview:large', 'max-image-preview:none', 'robots meta lacks max-image-preview:large'],
    ['og:locale', 'property="og:locale"', 'property="og:other"', 'missing og:locale'],
    ['article:published_time', 'article:published_time', 'article:other', 'missing article:published_time'],
  ])('meta: requires %s', async (_name, search, replacement, message) => {
    expect(await failuresAfter(post, search, replacement)).toEqual([fail(post, message)]);
  });

  it.each([post, 'index.html', '404.html'])('json-ld: rejects a nested Person node on %s', async (file) => {
    const script = '<script type="application/ld+json">{"@graph":[{"author":{"@type":"Person"}}]}</script>';
    expect(await failuresAfter(file, ...inBody(script))).toEqual([fail(file, 'JSON-LD has a Person node')]);
  });

  it('json-ld: requires the organization as the post author', async () => {
    const author = '"author":{"@type":"Organization","@id":"https://kingdavidconsulting.com/#';
    expect(await failuresAfter(post, `${author}organization"`, `${author}someone"`)).toEqual([
      fail(post, 'BlogPosting author is not https://kingdavidconsulting.com/#organization'),
    ]);
  });

  it('search index: must exist and be an array with one entry per post', async () => {
    const index = 'search-index.json';
    expect(await failuresWithout(index)).toEqual([fail(index, 'missing')]);
    expect(await failuresAfter(index, /^[\s\S]*$/, '{}')).toEqual([fail(index, 'does not parse as a JSON array')]);
    expect(await failuresAfter(index, /^[\s\S]*$/, '[{"minutes":1}]')).toEqual([
      fail(index, 'has 1 entries, expected one per post page (2)'),
    ]);
  });

  it('search index: every entry needs a positive integer minutes', async () => {
    const index = 'search-index.json';
    const bad = (n: number) => fail(index, `entry ${n} has no positive integer "minutes"`);
    const run = (second: string) => failuresAfter(index, /^[\s\S]*$/, `[{"minutes":1},${second}]`);
    expect(await run('{"minutes":1}')).toEqual([]);
    for (const second of ['{}', 'null', '{"minutes":0}', '{"minutes":-1}', '{"minutes":1.5}', '{"minutes":"2"}']) {
      expect(await run(second), second).toEqual([bad(2)]);
    }
  });

  it('search index: is at most 300000 gzip bytes', async () => {
    const big = JSON.stringify([{ text: randomBytes(400_000).toString('base64'), minutes: 1 }, { minutes: 1 }]);
    expect(await failuresAfter('search-index.json', /^[\s\S]*$/, big)).toEqual([
      fail('search-index.json', `is ${gzipSync(big).length} gzip bytes, at most 300000`),
    ]);
  });

  it('llms.txt: must exist and list every post', async () => {
    expect(await failuresWithout('llms.txt')).toEqual([fail('llms.txt', 'missing')]);
    expect(await failuresAfter('llms.txt', `(${origin}/first-post.md)`, '()')).toEqual([
      fail('llms.txt', `missing post ${origin}/first-post.md`),
    ]);
  });

  it('robots: requires the Content-Signal line', async () => {
    expect(await failuresAfter('robots.txt', 'Content-Signal:', '# Content-Signal:')).toEqual([
      fail('robots.txt', 'missing line "Content-Signal: search=yes, ai-input=yes, ai-train=yes"'),
    ]);
  });

  it('javascript budget: counts search.js on the search page', async () => {
    const dist = await copyDist();
    await writeFile(path.join(dist, 'search.js'), scriptOfGzipSize(4096));
    const total = 4096 + gzipSync(await readFile(path.join(dist, 'b.js'))).length;
    expect((await verifyDist(dist)).failures).toEqual([fail('search/index.html', `JavaScript is ${total} gzip bytes, at most 4096`)]);
  });

  it.each([post, '404.html', 'first-post.md', 'llms.txt', 'rss.xml'])('email: rejects a mailto: link in %s', async (file) => {
    const failures = await failuresAfter(file, /$/, '\n<!-- MailTo: -->');
    expect(failures).toContain(fail(file, 'contains a mailto: link'));
  });

  it('email: rejects an address in an HTML page and in search-index.json', async () => {
    const address = 'someone@example.com';
    const message = `contains an email address "${address}"`;
    expect(await failuresAfter(post, ...inBody(`<p>Write to ${address}.</p>`))).toEqual([fail(post, message)]);
    expect(await failuresAfter('search-index.json', '[{', `[{"note":"${address}",`)).toEqual([fail('search-index.json', message)]);
  });

  it('email: allows image names, npm scopes and versions', async () => {
    const text = '<p>logo@2x.png icon@3x.webp @azure/identity npm i @azure/identity vitest@5.1.2</p>';
    expect(await failuresAfter(post, ...inBody(text))).toEqual([]);
  });

  it.each([
    'git@github.com:org/repo.git',
    'ssh://git@github.com/x',
    'Git@github.com:org/repo.git',
    'notes@v2.md',
    'img@2x.ico',
    'user@host.ts',
  ])('email: allows %s', async (text) => {
    expect(await failuresAfter(post, ...inBody(`<pre>${text}</pre>`))).toEqual([]);
  });

  it.each([
    ['info@github.com', 'info@github.com'],
    ['info&#64;example.com', 'info@example.com'],
    ['info&#064;example.com', 'info@example.com'],
    ['info&#x40;example.com', 'info@example.com'],
    ['info&#X040;example.com', 'info@example.com'],
    ['info&commat;example.com', 'info@example.com'],
  ])('email: rejects %s', async (text, address) => {
    expect(await failuresAfter(post, ...inBody(`<p>${text}</p>`))).toEqual([fail(post, `contains an email address "${address}"`)]);
  });

  it.each([
    ['info&#64example.com', 'info@example.com'],
    ['info&#x40;example&#46com', 'info@example.com'],
    ['info&#x40-host&period;com', 'info@-host.com'],
    ['&#105;nfo&#64;example.com', 'info@example.com'],
  ])('email: decodes references before matching %s', async (text, address) => {
    expect(await failuresAfter(post, ...inBody(`<p>${text}</p>`))).toEqual([fail(post, `contains an email address "${address}"`)]);
  });

  it.each(['mailto&#58;', 'mailto&#58x', 'mailto&#x3a;', 'mailto&colon;', '&#109;ailto:'])(
    'email: rejects an obfuscated mailto link %s',
    async (link) => {
      expect(await failuresAfter(post, ...inBody(`<a href="${link}">x</a>`))).toContain(fail(post, 'contains a mailto: link'));
    },
  );

  it('email: consumes every hex digit of an unterminated reference, as a browser does (U+040E)', async () => {
    expect(await failuresAfter(post, ...inBody('<p>info&#x40example.com</p>'))).toEqual([]);
    expect(await failuresAfter(post, ...inBody('<p>info&#x40;example.com</p>'))).toEqual([
      fail(post, 'contains an email address "info@example.com"'),
    ]);
  });

  it.each(['amp', 'lt', 'gt', 'quot', 'nbsp'])('email: decodes the legacy reference &%s with and without ";"', async (name) => {
    for (const reference of [`&${name}`, `&${name};`]) {
      expect(await failuresAfter(post, ...inBody(`<p>${reference}info&#64;example.com</p>`))).toEqual([
        fail(post, 'contains an email address "info@example.com"'),
      ]);
    }
  });

  it.each(['info&commatexample.com', 'info&COMMAT;example.com'])('email: leaves %s literal, as a browser does', async (text) => {
    expect(await failuresAfter(post, ...inBody(`<p>${text}</p>`))).toEqual([]);
  });

  it('email: allows decoded false-positive escapes and harmless references', async () => {
    const text = '<pre>git&#64github.com logo&#x40;2x.png &amp;#64; mailto&#59; &#99999999; &#x110000</pre>';
    expect(await failuresAfter(post, ...inBody(text))).toEqual([]);
  });

  const tagPage = 'tag/azure/index.html';

  it('item list: requires a mainEntity ItemList on a CollectionPage', async () => {
    const missing = fail('archive/index.html', 'CollectionPage has no mainEntity ItemList');
    expect(await failuresAfter('archive/index.html', '"mainEntity"', '"other"')).toEqual([missing]);
    expect(await failuresAfter('archive/index.html', '"ItemList"', '"Thing"')).toEqual([missing]);
    // A page with no CollectionPage needs no ItemList.
    const plain = '<script type="application/ld+json">{"@type":"WebPage"}</script>';
    expect(await failuresAfter(about, ...inBody(plain))).toEqual([]);
  });

  it('item list: rejects a wrong numberOfItems', async () => {
    expect(await failuresAfter('archive/index.html', '"numberOfItems":2', '"numberOfItems":3')).toEqual([
      fail('archive/index.html', 'ItemList numberOfItems is 3, but it has 2 items'),
    ]);
  });

  it('item list: rejects a skipped position', async () => {
    expect(await failuresAfter('archive/index.html', '"position":2', '"position":3')).toEqual([
      fail('archive/index.html', 'ItemList positions are not 1..2 in order'),
    ]);
  });

  it.each([
    [`${origin}/gone`, 'is not a file in dist'],
    ['/first-post', 'is not an absolute URL of this blog'],
  ])('item list: rejects the item url %s', async (url, message) => {
    const failures = await failuresAfter('archive/index.html', `"url":"${origin}/first-post"`, `"url":"${url}"`);
    expect(failures).toContain(fail('archive/index.html', `ItemList url "${url}" ${message}`));
  });

  it.each([
    [tagPage, /(class="card-title"><a href=")[^"]*/],
    ['tags/index.html', /(class="topic-list">\s*<li><a href=")[^"]*/],
    ['archive/index.html', /(class="archive-list">\s*<li>.*?<a href=")[^"]*/],
  ])('item list: rejects a visible list that differs on %s', async (file, link) => {
    const dist = await copyDist();
    const target = path.join(dist, file);
    const before = await readFile(target, 'utf8');
    const after = before.replace(link, '$1/search');
    expect(after).not.toBe(before);
    await writeFile(target, after);
    expect((await verifyDist(dist)).failures).toEqual([fail(file, 'ItemList differs from the visible list')]);
  });

  it('item list: picks the visible list from the markup on a paged topic index', async () => {
    const dist = await copyDist();
    const paged = 'tags/page/2/index.html';
    const target = path.join(dist, paged);
    await cp(path.join(dist, 'tags/index.html'), target);
    const differs = fail(paged, 'ItemList differs from the visible list');

    const copied = (await verifyDist(dist)).failures;
    // The page is checked: its canonical still names /tags.
    expect(copied).toContain(fail(paged, `canonical is "${origin}/tags", expected "${origin}/tags/page/2"`));
    expect(copied).not.toContain(differs);

    const before = await readFile(target, 'utf8');
    const after = before.replace(/(class="topic-list">\s*<li><a href=")[^"]*/, '$1/search');
    expect(after).not.toBe(before);
    await writeFile(target, after);
    expect((await verifyDist(dist)).failures).toContain(differs);
  });

  it('fails on a directory that does not exist', async () => {
    const { failures } = await verifyDist(path.join(tmp, 'nowhere'));
    expect(failures).toHaveLength(1);
    expect(failures[0]).toContain('cannot read');
  });
});

describe('verify-dist CLI', () => {
  const run = (dist: string) =>
    promisify(execFile)(path.join(blogDir, 'node_modules/.bin/tsx'), [path.join(blogDir, 'scripts/verify-dist.ts'), '--dist', dist]);

  it('resolves --dist against the repo root and defaults to blog/dist', () => {
    const root = path.dirname(blogDir);
    expect(parseVerifyArgs([])).toBe(path.join(root, 'blog/dist'));
    expect(parseVerifyArgs(['--dist', 'out/x'])).toBe(path.join(root, 'out/x'));
  });

  it('prints ok with the page count and exits 0', async () => {
    await expect(run(built)).resolves.toMatchObject({ stdout: 'verify-dist: ok 9 pages\n' });
  });

  it('prints every failure and exits 1', async () => {
    const dist = await copyDist();
    await rm(path.join(dist, 'first-post.md'));
    await rm(path.join(dist, 'robots.txt'));
    await expect(run(dist)).rejects.toMatchObject({
      code: 1,
      stderr: `${fail('robots.txt', 'missing')}\n${fail(post, 'missing sibling first-post.md')}\n`,
    });
  });
});

describe('staticwebapp.config.json', () => {
  interface Config {
    routes: { route: string }[];
    globalHeaders: Record<string, string>;
  }
  const load = async () => JSON.parse(await readFile(path.join(blogDir, 'staticwebapp.config.json'), 'utf8')) as Config;

  // Enforced here, with the style-src of the main site's report-only policy.
  it('enforces a CSP with self and Clarity scripts, inline styles and the beacon endpoint', async () => {
    const csp = (await load()).globalHeaders['Content-Security-Policy'];
    const directives = csp?.split('; ');
    expect(directives).toContain("script-src 'self' https://www.clarity.ms https://scripts.clarity.ms");
    expect(directives).toContain("img-src 'self' data: https://*.clarity.ms https://c.bing.com");
    expect(directives).toContain("style-src 'self' 'unsafe-inline'");
    expect(directives).toContain("connect-src 'self' https://kingdavidconsulting.com https://*.clarity.ms");
  });

  it('has no /api routes', async () => {
    expect((await load()).routes.filter(({ route }) => route.startsWith('/api'))).toEqual([]);
  });
});
