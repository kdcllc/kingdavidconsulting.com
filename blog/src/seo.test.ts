import { describe, expect, it } from 'vitest';
import type { PostFrontmatter } from '../../api/src/shared/blogPost';
import type { Entry } from './content';
import { llmsTxt, robots, rss, sitemap, type SitemapEntry } from './feeds';
import {
  BLOG_ID,
  BLOG_NAME,
  blogJsonLd,
  BRAND,
  collectionJsonLd,
  type Crumb,
  jsonLdScript,
  ORG_ID,
  postJsonLd,
  webPageJsonLd,
} from './jsonld';
import type { PostCard } from './site';
import { HOME_DESCRIPTION } from './templates';

const B = 'https://tech.kingdavidconsulting.com';
const S = 'https://kingdavidconsulting.com';
const ORG = { '@type': 'Organization', '@id': `${S}/#organization`, name: BRAND, url: S, logo: `${S}/images/logos/site-logo-large.png` };

const fm = (slug: string, over: Partial<PostFrontmatter> = {}): PostFrontmatter => ({
  title: `Title ${slug}`,
  description: `Description ${slug}`,
  slug,
  datePublished: '2026-01-02',
  tags: ['ai', 'azure'],
  relatedServices: ['/agent-kit'],
  ...over,
});
const entry = (slug: string, over: Partial<PostFrontmatter> = {}): Entry => ({ file: `${slug}.md`, fm: fm(slug, over), body: '' });
const card = (slug: string, cover?: string): PostCard => ({
  slug,
  title: `Title ${slug}`,
  description: 'd',
  datePublished: '2026-01-02',
  dateModified: '2026-01-02',
  tags: [],
  ...(cover ? { cover: { src: cover, alt: '', width: 1, height: 1 } } : {}),
  words: 1,
  minutes: 1,
});
const crumbs: Crumb[] = [
  { name: 'Tech Blog', url: `${B}/` },
  { name: 'Topics', url: `${B}/tags` },
];
const crumbList = {
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Tech Blog', item: `${B}/` },
    { '@type': 'ListItem', position: 2, name: 'Topics', item: `${B}/tags` },
  ],
};
const page = { url: `${B}/x`, name: 'N', description: 'D', crumbs };
const roundTrip = (value: object[]) => expect(JSON.parse(JSON.stringify(value))).toStrictEqual(value);

describe('JSON-LD', () => {
  it('exports stable names and ids', () => {
    expect([BRAND, BLOG_NAME]).toEqual(['King David Consulting', 'King David Consulting Tech Blog']);
    expect(ORG_ID).toBe(`${S}/#organization`);
    expect(BLOG_ID).toBe(`${B}/#blog`);
    expect(jsonLdScript({ a: '<' })).toBe('<script type="application/ld+json">{"a":"\\u003c"}</script>');
  });

  it('keeps the two-argument postJsonLd fields', () => {
    const [post, list] = postJsonLd(fm('a'), `${B}/og/a.png`);
    expect(post).toMatchObject({
      '@type': 'BlogPosting',
      '@id': `${B}/a#article`,
      url: `${B}/a`,
      headline: 'Title a',
      description: 'Description a',
      datePublished: '2026-01-02',
      dateModified: '2026-01-02',
      inLanguage: 'en',
      isPartOf: { '@id': BLOG_ID },
      image: [`${B}/og/a.png`],
      mainEntityOfPage: `${B}/a`,
      keywords: 'ai, azure',
      articleSection: 'AI',
    });
    expect(post).toHaveProperty('author', ORG);
    expect(post).toHaveProperty('publisher', ORG);
    expect(post).not.toHaveProperty('wordCount');
    expect(list).toMatchObject({
      itemListElement: [
        { position: 1, name: BLOG_NAME, item: `${B}/` },
        { position: 2, name: 'Title a', item: `${B}/a` },
      ],
    });
  });

  it('adds the cover, word count and given crumbs to a post', () => {
    const [post, list] = postJsonLd(fm('a', { tags: [] }), 'og', { cover: `${B}/images/c.webp`, words: 0, crumbs });
    expect(post).toMatchObject({ image: [`${B}/images/c.webp`, 'og'], wordCount: 0 });
    expect(post).not.toHaveProperty('articleSection');
    expect(list).toEqual(crumbList);
  });

  it('lists at most 20 posts in the Blog node', () => {
    const cards = Array.from({ length: 21 }, (_, i) => card(`p${i}`, i === 0 ? '/images/c.webp' : undefined));
    const [blog] = blogJsonLd('D', cards) as [{ blogPost: object[] }];
    expect(blog).toMatchObject({ '@id': BLOG_ID, inLanguage: 'en', publisher: ORG, description: 'D' });
    expect(blog.blogPost).toHaveLength(20);
    expect(blog.blogPost[0]).toStrictEqual({
      '@type': 'BlogPosting',
      '@id': `${B}/p0#article`,
      headline: 'Title p0',
      url: `${B}/p0`,
      datePublished: '2026-01-02',
      image: `${B}/images/c.webp`,
    });
    expect(blog.blogPost[1]).not.toHaveProperty('image');
    expect(blogJsonLd('D')).toMatchObject([{ blogPost: [] }]);
  });

  it('builds a collection page with an item list and breadcrumbs', () => {
    expect(collectionJsonLd({ ...page, items: [{ url: `${B}/a`, name: 'A' }] })).toStrictEqual([
      {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        '@id': `${B}/x#webpage`,
        url: `${B}/x`,
        name: 'N',
        description: 'D',
        inLanguage: 'en',
        isPartOf: { '@id': BLOG_ID },
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: 1,
          itemListElement: [{ '@type': 'ListItem', position: 1, url: `${B}/a`, name: 'A' }],
        },
      },
      crumbList,
    ]);
  });

  it.each(['AboutPage', 'WebPage'] as const)('builds a %s node with breadcrumbs', (type) => {
    expect(webPageJsonLd({ ...page, type })).toStrictEqual([
      {
        '@context': 'https://schema.org',
        '@type': type,
        '@id': `${B}/x#webpage`,
        url: `${B}/x`,
        name: 'N',
        description: 'D',
        inLanguage: 'en',
        isPartOf: { '@id': BLOG_ID },
        publisher: ORG,
      },
      crumbList,
    ]);
  });

  it('makes a path-form post cover absolute', () => {
    const [post] = postJsonLd(fm('a'), 'og', { cover: '/images/c.webp' });
    expect(post).toHaveProperty('image', [`${B}/images/c.webp`, 'og']);
  });

  it('makes a path-form collection or web page url absolute', () => {
    const relative = { ...page, url: '/x' };
    expect(collectionJsonLd({ ...relative, items: [] })).toStrictEqual(collectionJsonLd({ ...page, items: [] }));
    expect(webPageJsonLd({ ...relative, type: 'WebPage' })).toStrictEqual(webPageJsonLd({ ...page, type: 'WebPage' }));
  });

  it('never emits a Person and survives a JSON round trip', () => {
    const outputs = [
      postJsonLd(fm('a'), 'og'),
      postJsonLd(fm('a'), 'og', { cover: `${B}/c`, words: 2, crumbs }),
      blogJsonLd('D', [card('a')]),
      collectionJsonLd({ ...page, items: [] }),
      webPageJsonLd({ ...page, type: 'WebPage' }),
    ];
    for (const output of outputs) {
      expect(JSON.stringify(output)).not.toContain('Person');
      roundTrip(output);
    }
  });
});

describe('sitemap', () => {
  const posts = [entry('a', { cover: '/images/c.webp', dateModified: '2026-03-01' }), entry('b')];
  const pages = [entry('about')];

  it('lists home, posts with cover images, pages and then extra entries in order', () => {
    const extra: SitemapEntry[] = [{ loc: `${B}/tags`, lastmod: '2026-03-01', images: [`${B}/i.png`] }, { loc: `${B}/archive` }];
    const xml = sitemap(posts, pages, extra);
    expect(xml).toContain('xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"');
    expect(xml.match(/<url>.*<\/url>/g)).toEqual([
      `<url><loc>${B}/</loc><lastmod>2026-03-01</lastmod></url>`,
      `<url><loc>${B}/a</loc><lastmod>2026-03-01</lastmod><image:image><image:loc>${B}/images/c.webp</image:loc></image:image></url>`,
      `<url><loc>${B}/b</loc><lastmod>2026-01-02</lastmod></url>`,
      `<url><loc>${B}/page/about</loc><lastmod>2026-01-02</lastmod></url>`,
      `<url><loc>${B}/tags</loc><lastmod>2026-03-01</lastmod><image:image><image:loc>${B}/i.png</image:loc></image:image></url>`,
      `<url><loc>${B}/archive</loc></url>`,
    ]);
  });

  it('makes path-form extra locations and images absolute', () => {
    const xml = sitemap([], [], [{ loc: '/tags', images: ['/i.png'] }]);
    expect(xml).toContain(`<url><loc>${B}/tags</loc><image:image><image:loc>${B}/i.png</image:loc></image:image></url>`);
  });

  it.each([`${B}/tags`, '/tags'])('rejects two extra entries for the same page, the second as %s', (loc) => {
    expect(() => sitemap(posts, pages, [{ loc: `${B}/tags` }, { loc }])).toThrow(new Error(`sitemap: duplicate URL ${B}/tags`));
  });

  it.each([`${B}/`, `${B}/b`, `${B}/page/about`])('rejects the duplicate %s', (loc) => {
    expect(() => sitemap(posts, pages, [{ loc }])).toThrow(new Error(`sitemap: duplicate URL ${loc}`));
  });
});

describe('rss, robots and llms.txt', () => {
  it('dates the channel by the newest change and names its image', () => {
    const xml = rss([entry('b', { datePublished: '2026-02-01' }), entry('a', { dateModified: '2026-03-01' })]);
    expect(xml).toContain('<lastBuildDate>Sun, 01 Mar 2026 00:00:00 GMT</lastBuildDate>');
    expect(xml).toContain(`<image>\n<url>${B}/icon192x192.png</url>\n<title>${BLOG_NAME}</title>\n<link>${B}/</link>\n</image>`);
    expect(xml.match(/<item>/g)).toHaveLength(2);
  });

  it('omits lastBuildDate without posts', () => {
    expect(rss([])).not.toContain('lastBuildDate');
  });

  it('writes the exact robots.txt', () => {
    expect(robots()).toBe(`User-agent: *\nContent-Signal: search=yes, ai-input=yes, ai-train=yes\nAllow: /\n\nSitemap: ${B}/sitemap.xml\n`);
  });

  it('writes llms.txt with posts newest first', () => {
    const posts = [entry('old'), entry('new', { datePublished: '2026-05-01' })];
    expect(llmsTxt(posts, [entry('about')])).toBe(
      `# ${BLOG_NAME}\n\n> ${HOME_DESCRIPTION}\n\n## Posts\n` +
        `- [Title new](${B}/new.md): Description new\n- [Title old](${B}/old.md): Description old\n\n` +
        `## Pages\n- [Title about](${B}/page/about)\n`,
    );
  });
});
