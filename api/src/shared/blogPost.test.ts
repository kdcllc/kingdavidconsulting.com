import { describe, expect, it } from 'vitest';
import {
  BLOG_ORIGIN,
  BODY_MAX_BYTES,
  FRONTMATTER_KEYS,
  IMAGES_DIR,
  PAGES_DIR,
  POSTS_DIR,
  SERVICE_PATHS,
  SITE_ORIGIN,
  SLUG_MAX,
  SLUG_RE,
  canonicalFor,
  parsePost,
  postPath,
  serializePost,
  validateFrontmatter,
  type PostFrontmatter,
} from './blogPost.js';

const minimal = {
  title: 'A post',
  description: 'd'.repeat(50),
  slug: 'a-post',
  datePublished: '2026-01-02',
  relatedServices: ['/agent-kit'],
};

const full: PostFrontmatter = {
  ...minimal,
  title: 'Title: with "quotes" --- and \u2028 separator',
  seoTitle: 'Short',
  dateModified: '2026-02-03',
  tags: ['ai', '.net'],
  cover: '/images/a/cover.webp',
  coverAlt: 'A cover',
  relatedServices: ['/agent-kit', '/for-ministries'],
  draft: true,
};

const fields = (data: unknown): string[] => {
  const result = validateFrontmatter(data);
  return result.ok ? [] : result.errors.map((e) => e.field);
};

const words = (n: number) => Array.from({ length: n }, () => 'a').join(' ');

describe('relatedServices duplicates', () => {
  it('names the problem', () => {
    const result = validateFrontmatter({ ...minimal, relatedServices: ['/agent-kit', '/for-ministries', '/agent-kit'] });
    expect(result).toEqual({ ok: false, errors: [{ field: 'relatedServices', message: 'must not list the same service twice' }] });
  });
});

describe('constants and paths', () => {
  it('freezes the contract values', () => {
    expect([BLOG_ORIGIN, SITE_ORIGIN]).toEqual(['https://tech.kingdavidconsulting.com', 'https://kingdavidconsulting.com']);
    expect([POSTS_DIR, PAGES_DIR, IMAGES_DIR]).toEqual(['blog/content/posts', 'blog/content/pages', 'blog/content/images']);
    expect([SLUG_MAX, BODY_MAX_BYTES, FRONTMATTER_KEYS.length]).toEqual([120, 200_000, 11]);
    expect(SLUG_RE.test('a-1')).toBe(true);
    expect([...SERVICE_PATHS].sort()).toEqual(
      [
        '/for-ministries',
        '/microsoft-copilot-consulting',
        '/agent-kit',
        '/ai-agent-development-azure',
        '/azure-cost-optimization',
        '/dotnet-modernization',
        '/azure-migration-modernization',
        '/forward-deployed-engineer',
      ].sort(),
    );
  });

  it('builds post paths and canonicals', () => {
    expect(postPath('x')).toBe('blog/content/posts/x.md');
    expect(canonicalFor('post', 'x')).toBe('https://tech.kingdavidconsulting.com/x');
    expect(canonicalFor('page', 'x')).toBe('https://tech.kingdavidconsulting.com/page/x');
  });
});

describe('validateFrontmatter', () => {
  it('applies defaults', () => {
    expect(validateFrontmatter(minimal)).toStrictEqual({
      ok: true,
      value: { ...minimal, tags: [], dateModified: '2026-01-02', draft: false },
    });
  });

  it('accepts every field', () => {
    expect(validateFrontmatter(full)).toStrictEqual({ ok: true, value: full });
  });

  it.each<[string, Record<string, unknown>]>([
    ['title 110 characters', { title: 'a'.repeat(110), seoTitle: 's' }],
    ['title 65 characters without seoTitle', { title: 'a'.repeat(65) }],
    ['title 20 words', { title: words(20) }],
    ['seoTitle 65', { seoTitle: 'a'.repeat(65) }],
    ['description 160', { description: 'd'.repeat(160) }],
    ['slug 120', { slug: 'a'.repeat(120) }],
    ['same-day modification', { dateModified: '2026-01-02' }],
    ['8 tags of 40', { tags: Array.from({ length: 8 }, () => 't'.repeat(40)) }],
    ['3 services', { relatedServices: SERVICE_PATHS.slice(0, 3) }],
    ...['avif', 'png', 'jpg', 'svg'].map((ext): [string, Record<string, unknown>] => [ext, { cover: `/images/c.${ext}`, coverAlt: 'c' }]),
  ])('accepts %s', (_name, patch) => {
    expect(fields({ ...minimal, ...patch })).toEqual([]);
  });

  it.each<[string, Record<string, unknown>]>([
    ['title', { title: undefined }],
    ['title', { title: '' }],
    ['title', { title: 'a'.repeat(111), seoTitle: 's' }],
    ['title', { title: words(21) }],
    ['seoTitle', { title: 'a'.repeat(66) }],
    ['seoTitle', { seoTitle: '' }],
    ['seoTitle', { seoTitle: 'a'.repeat(66) }],
    ['description', { description: 'd'.repeat(49) }],
    ['description', { description: 'd'.repeat(161) }],
    ['slug', { slug: 'A-post' }],
    ['slug', { slug: 'a--b' }],
    ['slug', { slug: 'a'.repeat(121) }],
    ['datePublished', { datePublished: '2026-02-30' }],
    ['datePublished', { datePublished: '2026-1-2' }],
    ['dateModified', { dateModified: 'soon' }],
    ['dateModified', { dateModified: '2026-01-01' }],
    ['tags', { tags: 'ai' }],
    ['tags', { tags: Array.from({ length: 9 }, () => 't') }],
    ['tags', { tags: [''] }],
    ['tags', { tags: ['t'.repeat(41)] }],
    ['cover', { cover: '/img/c.png', coverAlt: 'c' }],
    ['cover', { cover: '/images/c.gif', coverAlt: 'c' }],
    ['cover', { cover: '/images/../c.png', coverAlt: 'c' }],
    ['coverAlt', { cover: '/images/c.png' }],
    ['coverAlt', { coverAlt: 5 }],
    ['relatedServices', { relatedServices: undefined }],
    ['relatedServices', { relatedServices: [] }],
    ['relatedServices', { relatedServices: SERVICE_PATHS.slice(0, 4) }],
    ['relatedServices', { relatedServices: ['/pricing'] }],
    ['relatedServices', { relatedServices: ['/agent-kit', '/agent-kit'] }],
    ['draft', { draft: 'yes' }],
    ['canonical', { canonical: 'https://example.com' }],
    ['extra', { extra: 1 }],
  ])('rejects a bad %s (%j)', (field, patch) => {
    expect(fields({ ...minimal, ...patch })).toEqual([field]);
  });

  it.each([null, [], 'x'])('rejects non-object %j', (data) => {
    expect(fields(data)).toEqual(['frontmatter']);
  });
});

describe('serializePost and parsePost', () => {
  it('writes keys in order and skips defaults', () => {
    const text = serializePost({ ...minimal, draft: false, tags: [], dateModified: '2026-01-02' }, 'Body  \n\n\n');
    expect(text).toBe(
      `---\ntitle: "A post"\ndescription: "${'d'.repeat(50)}"\nslug: "a-post"\ndatePublished: "2026-01-02"\n` +
        'relatedServices: ["/agent-kit"]\n---\n\nBody\n',
    );
  });

  it.each(['Body', '\n# Heading\n\n---\n\ntext  \n\n', ''])('round trips every field with body %j', (body) => {
    expect(parsePost(serializePost(full, body))).toStrictEqual({ ok: true, data: full, body: `${body.trimEnd()}\n` });
  });

  it('round trips only the non-default fields', () => {
    const fm = { ...minimal, tags: [], draft: false, dateModified: minimal.datePublished };
    expect(parsePost(serializePost(fm, 'x'))).toStrictEqual({ ok: true, data: minimal, body: 'x\n' });
  });

  it('normalizes CRLF', () => {
    expect(parsePost('---\r\nslug: "a"\r\n---\r\n\r\none\r\ntwo\r\n')).toEqual({ ok: true, data: { slug: 'a' }, body: 'one\ntwo\n' });
  });

  it.each([
    ['no opening fence', 'title: "a"\n---\n', 'line 1'],
    ['no closing fence', '---\ntitle: "a"', 'line 2'],
    ['unknown key', '---\ncanonical: "a"\n---\n', 'line 2'],
    ['duplicate key', '---\nslug: "a"\nslug: "b"\n---\n', 'line 3'],
    ['non-JSON value', '---\nslug: a\n---\n', 'line 2'],
    ['other syntax', '---\ntags:\n  - a\n---\n', 'line 2'],
  ])('rejects %s', (_name, text, line) => {
    expect(parsePost(text)).toEqual({ ok: false, error: expect.stringContaining(`${line}:`) as string });
  });
});
