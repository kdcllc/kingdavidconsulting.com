import { BLOG_ORIGIN, canonicalFor } from '../../api/src/shared/blogPost';
import type { Entry } from './content';
import { escapeHtml as e } from './escape';
import { BLOG_NAME } from './jsonld';
import { HOME_DESCRIPTION } from './templates';

const RSS_LIMIT = 20;

const rfc822 = (date: string) => new Date(`${date}T00:00:00Z`).toUTCString();

/** RSS 2.0 of the newest posts; `posts` is already newest first. */
export function rss(posts: Entry[]): string {
  const items = posts.slice(0, RSS_LIMIT).map(({ fm }) => {
    const url = e(canonicalFor('post', fm.slug));
    return `<item>
<title>${e(fm.title)}</title>
<link>${url}</link>
<guid isPermaLink="true">${url}</guid>
<pubDate>${rfc822(fm.datePublished)}</pubDate>
<description>${e(fm.description)}</description>
${fm.tags.map((tag) => `<category>${e(tag)}</category>\n`).join('')}</item>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>${e(BLOG_NAME)}</title>
<link>${BLOG_ORIGIN}/</link>
<description>${e(HOME_DESCRIPTION)}</description>
<language>en</language>
<atom:link href="${BLOG_ORIGIN}/rss.xml" rel="self" type="application/rss+xml"/>
${items.join('\n')}
</channel>
</rss>
`;
}

export function sitemap(posts: Entry[], pages: Entry[]): string {
  const url = (loc: string, lastmod?: string) => `<url><loc>${e(loc)}</loc>${lastmod ? `<lastmod>${e(lastmod)}</lastmod>` : ''}</url>`;
  const lastmod = ({ fm }: Entry) => fm.dateModified ?? fm.datePublished;
  // The home page changes when its newest content does.
  const newest = posts.map(lastmod).sort().at(-1);
  const urls = [
    url(`${BLOG_ORIGIN}/`, newest),
    ...posts.map((post) => url(canonicalFor('post', post.fm.slug), lastmod(post))),
    ...pages.map((page) => url(canonicalFor('page', page.fm.slug), lastmod(page))),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`;
}

export function robots(): string {
  return `User-agent: *\nAllow: /\n\nSitemap: ${BLOG_ORIGIN}/sitemap.xml\n`;
}
