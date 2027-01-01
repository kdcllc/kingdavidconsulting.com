import { BLOG_ORIGIN, canonicalFor } from '../../api/src/shared/blogPost';
import type { Entry } from './content';
import { escapeHtml as e } from './escape';
import { BLOG_NAME, toAbsolute } from './jsonld';
import { absolute } from './site';
import { HOME_DESCRIPTION } from './templates';

/** The most posts the RSS feed lists. */
export const RSS_LIMIT = 20;

const rfc822 = (date: string) => new Date(`${date}T00:00:00Z`).toUTCString();

const lastmod = ({ fm }: Entry) => fm.dateModified ?? fm.datePublished;

/** The date of the newest change, so output does not depend on the build time. */
const newestChange = (posts: Entry[]) => posts.map(lastmod).sort().at(-1);

export interface SitemapEntry {
  loc: string;
  lastmod?: string;
  images?: string[];
}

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
  const built = newestChange(posts);
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>${e(BLOG_NAME)}</title>
<link>${BLOG_ORIGIN}/</link>
<description>${e(HOME_DESCRIPTION)}</description>
<language>en</language>
${built ? `<lastBuildDate>${rfc822(built)}</lastBuildDate>\n` : ''}<image>
<url>${BLOG_ORIGIN}/icon192x192.png</url>
<title>${e(BLOG_NAME)}</title>
<link>${BLOG_ORIGIN}/</link>
</image>
<atom:link href="${BLOG_ORIGIN}/rss.xml" rel="self" type="application/rss+xml"/>
${items.join('\n')}
</channel>
</rss>
`;
}

export function sitemap(posts: Entry[], pages: Entry[], extra: SitemapEntry[] = []): string {
  const entries: SitemapEntry[] = [
    // The home page changes when its newest content does.
    { loc: `${BLOG_ORIGIN}/`, lastmod: newestChange(posts) },
    ...posts.map((post) => ({
      loc: canonicalFor('post', post.fm.slug),
      lastmod: lastmod(post),
      images: post.fm.cover ? [absolute(post.fm.cover)] : [],
    })),
    ...pages.map((page) => ({ loc: canonicalFor('page', page.fm.slug), lastmod: lastmod(page) })),
    ...extra,
  ];
  const seen = new Set<string>();
  const urls = entries.map(({ loc: path, lastmod: modified, images = [] }) => {
    const loc = toAbsolute(path);
    if (seen.has(loc)) throw new Error(`sitemap: duplicate URL ${loc}`);
    seen.add(loc);
    const date = modified ? `<lastmod>${e(modified)}</lastmod>` : '';
    const tags = images.map((image) => `<image:image><image:loc>${e(toAbsolute(image))}</image:loc></image:image>`).join('');
    return `<url><loc>${e(loc)}</loc>${date}${tags}</url>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls.join('\n')}
</urlset>
`;
}

export function robots(): string {
  return `User-agent: *\nContent-Signal: search=yes, ai-input=yes, ai-train=yes\nAllow: /\n\nSitemap: ${BLOG_ORIGIN}/sitemap.xml\n`;
}

/** `/llms.txt`: the posts (as their Markdown copies) and pages for language models. */
export function llmsTxt(posts: Entry[], pages: Entry[]): string {
  const newestFirst = [...posts].sort((a, b) => b.fm.datePublished.localeCompare(a.fm.datePublished));
  return [
    `# ${BLOG_NAME}`,
    '',
    `> ${HOME_DESCRIPTION}`,
    '',
    '## Posts',
    ...newestFirst.map(({ fm }) => `- [${fm.title}](${BLOG_ORIGIN}/${fm.slug}.md): ${fm.description}`),
    '',
    '## Pages',
    ...pages.map(({ fm }) => `- [${fm.title}](${canonicalFor('page', fm.slug)})`),
    '',
  ].join('\n');
}
