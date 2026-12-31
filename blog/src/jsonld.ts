import { BLOG_ORIGIN, canonicalFor, SITE_ORIGIN, type PostFrontmatter } from '../../api/src/shared/blogPost';

export const BRAND = 'King David Consulting';
export const BLOG_NAME = `${BRAND} Tech Blog`;

const publisher = { '@type': 'Organization', name: BRAND, url: SITE_ORIGIN };

export function postJsonLd(fm: PostFrontmatter, image: string): object[] {
  const url = canonicalFor('post', fm.slug);
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: fm.title,
      description: fm.description,
      datePublished: fm.datePublished,
      dateModified: fm.dateModified ?? fm.datePublished,
      author: { '@type': 'Person', name: BRAND, url: SITE_ORIGIN },
      publisher,
      image,
      mainEntityOfPage: url,
      keywords: fm.tags.join(', '),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: BLOG_NAME, item: `${BLOG_ORIGIN}/` },
        { '@type': 'ListItem', position: 2, name: fm.title, item: url },
      ],
    },
  ];
}

export function blogJsonLd(description: string): object[] {
  return [{ '@context': 'https://schema.org', '@type': 'Blog', name: BLOG_NAME, url: `${BLOG_ORIGIN}/`, description, publisher }];
}

/** A JSON-LD script element; `<` is written as a JSON escape so the value cannot close the element. */
export function jsonLdScript(data: object): string {
  return `<script type="application/ld+json">${JSON.stringify(data).replaceAll('<', '\\u003c')}</script>`;
}
