import { BLOG_ORIGIN, canonicalFor, SITE_ORIGIN } from '../../api/src/shared/blogPost';
import type { Entry } from './content';
import { escapeHtml as e } from './escape';
import { BLOG_NAME, BRAND, blogJsonLd, jsonLdScript, postJsonLd } from './jsonld';
import { readingMinutes } from './markdown';

export const HOME_DESCRIPTION =
  'Practical notes on Azure, .NET and agentic AI from King David Consulting: architecture, code and lessons from client work.';

export const SERVICE_NAMES: Readonly<Record<string, string>> = {
  '/for-ministries': 'Technology for ministries',
  '/microsoft-copilot-consulting': 'Microsoft Copilot consulting',
  '/agent-kit': 'Agent Kit',
  '/ai-agent-development-azure': 'AI agent development on Azure',
  '/azure-cost-optimization': 'Azure cost optimization',
  '/dotnet-modernization': '.NET modernization',
  '/azure-migration-modernization': 'Azure migration and modernization',
  '/forward-deployed-engineer': 'Forward deployed engineer',
};

/** The share image file of each page, relative to the output root. */
export const ogPath = {
  home: 'og/home.png',
  post: (slug: string) => `og/${slug}.png`,
  page: (slug: string) => `og/page-${slug}.png`,
};

interface Head {
  title: string;
  description: string;
  /** Absent only on the 404 page, which is not indexed. */
  canonical?: string;
  image: string;
  type: 'website' | 'article';
  jsonLd?: object[];
}

function layout(head: Head, main: string, { beacon = true } = {}): string {
  const image = `${BLOG_ORIGIN}/${head.image}`;
  const meta = (key: 'name' | 'property', name: string, content: string) => `<meta ${key}="${name}" content="${e(content)}">`;
  const tags = [
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${e(head.title)}</title>`,
    meta('name', 'description', head.description),
    head.canonical ? `<link rel="canonical" href="${e(head.canonical)}">` : '<meta name="robots" content="noindex">',
    meta('property', 'og:type', head.type),
    meta('property', 'og:site_name', BLOG_NAME),
    meta('property', 'og:title', head.title),
    meta('property', 'og:description', head.description),
    ...(head.canonical ? [meta('property', 'og:url', head.canonical)] : []),
    meta('property', 'og:image', image),
    meta('property', 'og:image:width', '1200'),
    meta('property', 'og:image:height', '630'),
    meta('name', 'twitter:card', 'summary_large_image'),
    meta('name', 'twitter:title', head.title),
    meta('name', 'twitter:description', head.description),
    meta('name', 'twitter:image', image),
    meta('name', 'theme-color', '#3c2f2a'),
    `<link rel="alternate" type="application/rss+xml" title="${e(BLOG_NAME)}" href="/rss.xml">`,
    '<link rel="icon" type="image/png" sizes="16x16" href="/icon16x16.png">',
    '<link rel="icon" type="image/png" sizes="192x192" href="/icon192x192.png">',
    '<link rel="apple-touch-icon" sizes="180x180" href="/icon180x180.png">',
    '<link rel="stylesheet" href="/styles.css">',
    ...(beacon ? ['<script src="/b.js" defer></script>'] : []),
    ...(head.jsonLd ?? []).map(jsonLdScript),
  ];
  return `<!doctype html>
<html lang="en">
<head>
${tags.join('\n')}
</head>
<body>
<a class="skip-link" href="#main">Skip to content</a>
<header class="site-header">
<a class="brand" href="${e(SITE_ORIGIN)}">${e(BRAND)}</a>
<nav aria-label="Primary"><a href="/">Tech blog</a></nav>
</header>
<main id="main">
${main}
</main>
<footer class="site-footer">
<a href="${e(SITE_ORIGIN)}/privacy">Privacy</a>
<a href="/page/about">About</a>
<a href="/rss.xml">RSS</a>
</footer>
</body>
</html>
`;
}

const time = (date: string) => `<time datetime="${e(date)}">${e(date)}</time>`;

function relatedServices(paths: string[]): string {
  const items = paths.map((p) => `<li><a href="${e(SITE_ORIGIN + p)}">${e(SERVICE_NAMES[p] ?? p)}</a></li>`).join('\n');
  return `<section class="related">
<h2>Related services</h2>
<ul>
${items}
</ul>
</section>`;
}

export interface Cover {
  src: string;
  alt: string;
  width: number;
  height: number;
}

export function postPage({ fm }: Entry, body: { html: string; words: number }, cover?: Cover): string {
  const contact = `${SITE_ORIGIN}/contact?utm_source=blog&utm_medium=referral&utm_campaign=${encodeURIComponent(fm.slug)}`;
  const modified = fm.dateModified ?? fm.datePublished;
  const image = cover
    ? `<img class="cover" src="${e(cover.src)}" alt="${e(cover.alt)}" width="${cover.width}" height="${cover.height}" decoding="async" fetchpriority="high">`
    : '';
  return layout(
    {
      title: fm.seoTitle ?? fm.title,
      description: fm.description,
      canonical: canonicalFor('post', fm.slug),
      image: ogPath.post(fm.slug),
      type: 'article',
      jsonLd: postJsonLd(fm, `${BLOG_ORIGIN}/${ogPath.post(fm.slug)}`),
    },
    `<article>
<h1>${e(fm.title)}</h1>
<p class="meta">Published ${time(fm.datePublished)} · Updated ${time(modified)} · ${readingMinutes(body.words)} min read</p>
${fm.tags.length > 0 ? `<p class="tags">Tags: ${e(fm.tags.join(', '))}</p>` : ''}
${image}
${body.html}
</article>
${relatedServices(fm.relatedServices)}
<aside class="cta">
<p>Want help applying this to your own systems?</p>
<a class="cta-button" href="${e(contact)}">Talk to ${e(BRAND)}</a>
</aside>`,
  );
}

export function staticPage({ fm }: Entry, body: { html: string }): string {
  return layout(
    {
      title: fm.seoTitle ?? fm.title,
      description: fm.description,
      canonical: canonicalFor('page', fm.slug),
      image: ogPath.page(fm.slug),
      type: 'website',
    },
    `<article>
<h1>${e(fm.title)}</h1>
${body.html}
</article>
${relatedServices(fm.relatedServices)}`,
  );
}

export function homePage(posts: Entry[]): string {
  const items = posts
    .map(
      ({ fm }) => `<li>
<h2><a href="/${e(fm.slug)}">${e(fm.title)}</a></h2>
<p class="meta">${time(fm.datePublished)}</p>
<p>${e(fm.description)}</p>
</li>`,
    )
    .join('\n');
  return layout(
    {
      title: BLOG_NAME,
      description: HOME_DESCRIPTION,
      canonical: `${BLOG_ORIGIN}/`,
      image: ogPath.home,
      type: 'website',
      jsonLd: blogJsonLd(HOME_DESCRIPTION),
    },
    `<h1>${e(BLOG_NAME)}</h1>
<ul class="post-list">
${items}
</ul>`,
  );
}

export function notFoundPage(): string {
  return layout(
    { title: 'Page not found', description: 'The page you asked for does not exist on this blog.', image: ogPath.home, type: 'website' },
    `<h1>Page not found</h1>
<p><a href="/">Browse the latest posts</a></p>`,
    // Mistyped and scanned URLs must not count as page views.
    { beacon: false },
  );
}
