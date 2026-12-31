import { BLOG_ORIGIN, canonicalFor, SITE_ORIGIN, type PostFrontmatter } from '../../api/src/shared/blogPost';
import { absolute, type PostCard, tagLabel } from './site';

export const BRAND = 'King David Consulting';
export const BLOG_NAME = `${BRAND} Tech Blog`;

/** The main site's Organization node; see app/src/site/jsonLd.ts. */
export const ORG_ID = `${SITE_ORIGIN}/#organization`;
export const BLOG_ID = `${BLOG_ORIGIN}/#blog`;

const BLOG_POSTS_LIMIT = 20;

const organization = {
  '@type': 'Organization',
  '@id': ORG_ID,
  name: BRAND,
  url: SITE_ORIGIN,
  logo: `${SITE_ORIGIN}/images/logos/site-logo-large.png`,
};

export interface Crumb {
  name: string;
  url: string;
}

/** A site path becomes a blog URL; a full URL is kept. */
export const toAbsolute = (url: string): string => (url.startsWith('/') ? absolute(url) : url);

function breadcrumbs(crumbs: Crumb[]): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map(({ name, url }, index) => ({ '@type': 'ListItem', position: index + 1, name, item: toAbsolute(url) })),
  };
}

export function postJsonLd(fm: PostFrontmatter, image: string, extra: { cover?: string; words?: number; crumbs?: Crumb[] } = {}): object[] {
  const url = canonicalFor('post', fm.slug);
  const section = fm.tags[0];
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      '@id': `${url}#article`,
      url,
      headline: fm.title,
      description: fm.description,
      datePublished: fm.datePublished,
      dateModified: fm.dateModified ?? fm.datePublished,
      inLanguage: 'en',
      isPartOf: { '@id': BLOG_ID },
      author: organization,
      publisher: organization,
      image: extra.cover ? [toAbsolute(extra.cover), image] : [image],
      mainEntityOfPage: url,
      ...(extra.words === undefined ? {} : { wordCount: extra.words }),
      ...(section ? { articleSection: tagLabel(section) } : {}),
      keywords: fm.tags.join(', '),
    },
    breadcrumbs(
      extra.crumbs ?? [
        { name: BLOG_NAME, url: `${BLOG_ORIGIN}/` },
        { name: fm.title, url },
      ],
    ),
  ];
}

export function blogJsonLd(description: string, posts: PostCard[] = []): object[] {
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'Blog',
      '@id': BLOG_ID,
      name: BLOG_NAME,
      url: `${BLOG_ORIGIN}/`,
      description,
      inLanguage: 'en',
      publisher: organization,
      blogPost: posts.slice(0, BLOG_POSTS_LIMIT).map((post) => {
        const url = canonicalFor('post', post.slug);
        return {
          '@type': 'BlogPosting',
          '@id': `${url}#article`,
          headline: post.title,
          url,
          datePublished: post.datePublished,
          ...(post.cover ? { image: toAbsolute(post.cover.src) } : {}),
        };
      }),
    },
  ];
}

export function collectionJsonLd(page: {
  url: string;
  name: string;
  description: string;
  items: { url: string; name: string }[];
  crumbs: Crumb[];
}): object[] {
  const url = toAbsolute(page.url);
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      '@id': `${url}#webpage`,
      url,
      name: page.name,
      description: page.description,
      inLanguage: 'en',
      isPartOf: { '@id': BLOG_ID },
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: page.items.length,
        itemListElement: page.items.map(({ url, name }, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          url: toAbsolute(url),
          name,
        })),
      },
    },
    breadcrumbs(page.crumbs),
  ];
}

export function webPageJsonLd(page: {
  url: string;
  name: string;
  description: string;
  type: 'AboutPage' | 'WebPage';
  crumbs: Crumb[];
}): object[] {
  const url = toAbsolute(page.url);
  return [
    {
      '@context': 'https://schema.org',
      '@type': page.type,
      '@id': `${url}#webpage`,
      url,
      name: page.name,
      description: page.description,
      inLanguage: 'en',
      isPartOf: { '@id': BLOG_ID },
      publisher: organization,
    },
    breadcrumbs(page.crumbs),
  ];
}

/** A JSON-LD script element; `<` is written as a JSON escape so the value cannot close the element. */
export function jsonLdScript(data: object): string {
  return `<script type="application/ld+json">${JSON.stringify(data).replaceAll('<', '\\u003c')}</script>`;
}
