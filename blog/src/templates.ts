import { BLOG_ORIGIN, canonicalFor, SITE_ORIGIN } from '../../api/src/shared/blogPost';
import type { Entry } from './content';
import { escapeHtml as e } from './escape';
import { BLOG_NAME, BRAND, blogJsonLd, collectionJsonLd, type Crumb, jsonLdScript, postJsonLd, webPageJsonLd } from './jsonld';
import { readingMinutes } from './markdown';
import { SEARCH_IDS, SEARCH_PARAM, SEARCH_SCRIPT_PATH } from './searchDom';
import {
  absolute,
  fitDescription,
  fitTitle,
  formatDate,
  type ListingView,
  type PostCard,
  type PostNav,
  routes,
  tagLabel,
  type TagSummary,
  TOP_TAGS,
  type YearGroup,
} from './site';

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

const HOME_TITLE = `Azure, .NET and Agentic AI Blog | ${BRAND}`;
const HOME_CRUMB: Crumb = { name: 'Tech Blog', url: '/' };
const TOPICS_CRUMB: Crumb = { name: 'Topics', url: routes.tags };
const CARD_TAGS = 3;

type Section = 'latest' | 'topics' | 'archive';

interface Head {
  title: string;
  description: string;
  /** Absent on the pages that are not indexed (search and 404). */
  canonical?: string;
  /** Absolute URLs of the neighbouring listing pages. */
  prev?: string;
  next?: string;
  image: string;
  type: 'website' | 'article';
  article?: { published: string; modified: string; tags: string[] };
  jsonLd?: object[];
}

interface LayoutOptions {
  section?: Section;
  /** `listing` is the wide column, `prose` the article column. */
  column?: 'listing' | 'prose';
  beacon?: boolean;
  headerSearch?: boolean;
  script?: string;
}

const NAV: readonly { section: Section; href: string; label: string }[] = [
  { section: 'latest', href: '/', label: 'Latest' },
  { section: 'topics', href: routes.tags, label: 'Topics' },
  { section: 'archive', href: routes.archive, label: 'Archive' },
];

const SEARCH_INPUT = `type="search" name="${SEARCH_PARAM}" autocomplete="off" spellcheck="false" enterkeyhint="search" placeholder="Search posts"`;

const HEADER_SEARCH = `<form class="header-search" role="search" action="${routes.search}" method="get">
<label class="sr-only" for="header-q">Search posts</label>
<input id="header-q" ${SEARCH_INPUT}>
<button type="submit">Search</button>
</form>`;

function layout(head: Head, main: string, options: LayoutOptions = {}): string {
  const { section, column = 'listing', beacon = true, headerSearch = true, script } = options;
  const image = `${BLOG_ORIGIN}/${head.image}`;
  const meta = (key: 'name' | 'property', name: string, content: string) => `<meta ${key}="${name}" content="${e(content)}">`;
  const link = (rel: string, href: string) => `<link rel="${rel}" href="${e(href)}">`;
  const theme = (scheme: 'light' | 'dark', color: string) =>
    `<meta name="theme-color" media="(prefers-color-scheme: ${scheme})" content="${color}">`;
  const tags = [
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${e(head.title)}</title>`,
    meta('name', 'description', head.description),
    ...(head.canonical
      ? [link('canonical', head.canonical), meta('name', 'robots', 'max-snippet:-1, max-image-preview:large, max-video-preview:-1')]
      : [meta('name', 'robots', 'noindex')]),
    ...(head.prev ? [link('prev', head.prev)] : []),
    ...(head.next ? [link('next', head.next)] : []),
    meta('property', 'og:type', head.type),
    meta('property', 'og:site_name', BLOG_NAME),
    meta('property', 'og:locale', 'en_US'),
    meta('property', 'og:title', head.title),
    meta('property', 'og:description', head.description),
    ...(head.canonical ? [meta('property', 'og:url', head.canonical)] : []),
    meta('property', 'og:image', image),
    meta('property', 'og:image:width', '1200'),
    meta('property', 'og:image:height', '630'),
    ...(head.article
      ? [
          meta('property', 'article:published_time', head.article.published),
          meta('property', 'article:modified_time', head.article.modified),
          ...head.article.tags.map((tag) => meta('property', 'article:tag', tag)),
        ]
      : []),
    meta('name', 'twitter:card', 'summary_large_image'),
    meta('name', 'twitter:title', head.title),
    meta('name', 'twitter:description', head.description),
    meta('name', 'twitter:image', image),
    meta('name', 'color-scheme', 'light dark'),
    theme('light', '#FAFAF9'),
    theme('dark', '#0B0B0D'),
    `<link rel="alternate" type="application/rss+xml" title="${e(BLOG_NAME)}" href="/rss.xml">`,
    '<link rel="icon" type="image/png" sizes="16x16" href="/icon16x16.png">',
    '<link rel="icon" type="image/png" sizes="192x192" href="/icon192x192.png">',
    '<link rel="apple-touch-icon" sizes="180x180" href="/icon180x180.png">',
    '<link rel="stylesheet" href="/styles.css">',
    ...(beacon ? ['<script src="/b.js" defer></script>'] : []),
    ...(script ? [`<script src="${e(script)}" defer></script>`] : []),
    ...(head.jsonLd ?? []).map(jsonLdScript),
  ];
  const nav = NAV.map((item) => `<a href="${item.href}"${item.section === section ? ' aria-current="page"' : ''}>${item.label}</a>`).join(
    '\n',
  );
  return `<!doctype html>
<html lang="en">
<head>
${tags.join('\n')}
</head>
<body>
<a class="skip-link" href="#main">Skip to content</a>
<header class="site-header">
<a class="brand" href="${e(SITE_ORIGIN)}"><span aria-hidden="true">←</span> Back to main site</a>
<a class="home-link" href="/">Tech Blog</a>
<nav class="primary-nav" aria-label="Primary">
${nav}
</nav>
${headerSearch ? HEADER_SEARCH : ''}
</header>
<main id="main" class="${column}">
${main}
</main>
<footer class="site-footer">
<a href="${routes.tags}">Topics</a>
<a href="${routes.archive}">Archive</a>
<a href="${e(SITE_ORIGIN)}/about">About</a>
<a href="${e(SITE_ORIGIN)}/contact?utm_source=blog&amp;utm_medium=referral&amp;utm_campaign=footer">Contact</a>
<a href="/rss.xml">RSS</a>
<a href="${e(SITE_ORIGIN)}/privacy">Privacy</a>
<p class="copyright">© ${e(BRAND)} LLC</p>
</footer>
</body>
</html>
`;
}

const time = (date: string) => `<time datetime="${e(date)}">${e(formatDate(date))}</time>`;

interface CardOptions {
  heading?: 'h2' | 'h3';
  hero?: boolean;
}

/** The one card markup; its title link is stretched over the whole card by CSS, so it holds no other link. */
function card(post: PostCard, { heading = 'h2', hero = false }: CardOptions = {}): string {
  const labels = [...new Set(post.tags.map(tagLabel))].slice(0, CARD_TAGS);
  const { cover } = post;
  const media = cover
    ? `<img class="card-cover" src="${e(cover.src)}" alt="${e(cover.alt || post.title)}" width="${cover.width}" height="${cover.height}" decoding="async" ${hero ? 'fetchpriority="high"' : 'loading="lazy"'}>`
    : `<div class="card-cover card-placeholder" aria-hidden="true">${e(labels[0] ?? BRAND)}</div>`;
  const chips = labels.length > 0 ? `<ul class="chips">${labels.map((label) => `<li class="chip">${e(label)}</li>`).join('')}</ul>\n` : '';
  return `<article class="card${hero ? ' hero' : ''}">
${media}
<div class="card-body">
${hero ? '<p class="eyebrow">Latest</p>\n' : ''}<${heading} class="card-title"><a href="${e(routes.post(post.slug))}">${e(post.title)}</a></${heading}>
<p class="meta">${time(post.datePublished)} · ${post.minutes} min read</p>
${chips}<p class="card-description">${e(post.description)}</p>
</div>
</article>`;
}

const grid = (cards: PostCard[], options?: CardOptions) =>
  cards.length > 0 ? `<div class="card-grid">\n${cards.map((post) => card(post, options)).join('\n')}\n</div>` : '';

function pagination({ page, pages, basePath }: ListingView): string {
  if (pages <= 1) return '';
  const href = (n: number) => e(routes.listing(basePath, n));
  const numbers = Array.from({ length: pages }, (_, index) => index + 1)
    .map((n) => (n === page ? `<li><span aria-current="page">${n}</span></li>` : `<li><a href="${href(n)}">${n}</a></li>`))
    .join('');
  return `<nav class="pagination" aria-label="Pagination">
${page > 1 ? `<a href="${href(page - 1)}">Newer</a>` : ''}
<ol class="pages">${numbers}</ol>
${page < pages ? `<a href="${href(page + 1)}">Older</a>` : ''}
</nav>`;
}

/** The canonical URL of a listing page and of its neighbours. */
function listingLinks({ page, pages, basePath }: ListingView): Pick<Head, 'canonical' | 'prev' | 'next'> {
  const url = (n: number) => absolute(routes.listing(basePath, n));
  return {
    canonical: url(page),
    ...(page > 1 ? { prev: url(page - 1) } : {}),
    ...(page < pages ? { next: url(page + 1) } : {}),
  };
}

const postItems = (cards: PostCard[]) => cards.map((post) => ({ url: routes.post(post.slug), name: post.title }));

function tagBar(tags: TagSummary[]): string {
  const links = tags
    .filter((tag) => tag.count >= 2)
    .slice(0, TOP_TAGS)
    .map((tag) => `<a class="chip" href="${e(routes.tag(tag.slug))}">${e(tag.label)} <span class="count">${tag.count}</span></a>`);
  return `<nav class="tag-bar" aria-label="Topics">
${[...links, `<a class="all-topics" href="${routes.tags}">All topics →</a>`].join('\n')}
</nav>`;
}

export function homePage(listing: ListingView, topTags: TagSummary[]): string {
  const { cards, page, pages } = listing;
  const head = { image: ogPath.home, type: 'website' as const, ...listingLinks(listing) };
  if (page === 1) {
    const [newest, ...rest] = cards;
    return layout(
      { ...head, title: HOME_TITLE, description: HOME_DESCRIPTION, jsonLd: blogJsonLd(HOME_DESCRIPTION, cards) },
      [`<h1>${e(BLOG_NAME)}</h1>`, newest ? card(newest, { hero: true }) : '', tagBar(topTags), grid(rest), pagination(listing)]
        .filter(Boolean)
        .join('\n'),
      { section: 'latest' },
    );
  }
  const heading = `Latest posts — page ${page} of ${pages}`;
  const description = fitDescription(`${HOME_DESCRIPTION} Page ${page} of ${pages}.`);
  return layout(
    {
      ...head,
      title: fitTitle(`Latest posts, page ${page} of ${pages}`, BLOG_NAME),
      description,
      jsonLd: collectionJsonLd({
        url: head.canonical!,
        name: heading,
        description,
        items: postItems(cards),
        crumbs: [HOME_CRUMB, { name: `Page ${page}`, url: routes.listing(listing.basePath, page) }],
      }),
    },
    [`<h1>${e(heading)}</h1>`, grid(cards), pagination(listing)].filter(Boolean).join('\n'),
    { section: 'latest' },
  );
}

export function tagPage(tag: TagSummary, listing: ListingView): string {
  const { cards, page, pages } = listing;
  const paged = page > 1;
  const heading = `Posts on ${tag.label}${paged ? ` — page ${page} of ${pages}` : ''}`;
  const description = fitDescription(
    `${tag.count} ${tag.count === 1 ? 'post' : 'posts'} on ${tag.label} from ${BRAND}: Azure, .NET and agentic AI engineering notes.${paged ? ` Page ${page} of ${pages}.` : ''}`,
  );
  const links = listingLinks(listing);
  return layout(
    {
      title: fitTitle(`${tag.label} posts${paged ? `, page ${page}` : ''}`, BLOG_NAME),
      description,
      ...links,
      image: ogPath.home,
      type: 'website',
      jsonLd: collectionJsonLd({
        url: links.canonical!,
        name: heading,
        description,
        items: postItems(cards),
        crumbs: [HOME_CRUMB, TOPICS_CRUMB, { name: tag.label, url: routes.listing(listing.basePath, page) }],
      }),
    },
    [`<h1>${e(heading)}</h1>`, grid(cards), pagination(listing)].filter(Boolean).join('\n'),
    { section: 'topics' },
  );
}

/** A page that lists links to posts or topics: the topics index and the archive. */
function indexPage(
  page: { section: Section; path: string; heading: string; description: string; items: { url: string; name: string }[] },
  content: string,
): string {
  const url = absolute(page.path);
  const description = fitDescription(page.description);
  return layout(
    {
      title: fitTitle(page.heading, BLOG_NAME),
      description,
      canonical: url,
      image: ogPath.home,
      type: 'website',
      jsonLd: collectionJsonLd({
        url,
        name: page.heading,
        description,
        items: page.items,
        crumbs: [HOME_CRUMB, { name: page.heading, url: page.path }],
      }),
    },
    `<h1>${e(page.heading)}</h1>
${content}`,
    { section: page.section, column: 'prose' },
  );
}

export function tagsIndexPage(tags: TagSummary[]): string {
  const sorted = [...tags].sort((a, b) => a.label.localeCompare(b.label, 'en') || a.slug.localeCompare(b.slug, 'en'));
  const items = sorted
    .map((tag) => `<li><a href="${e(routes.tag(tag.slug))}">${e(tag.label)}</a> <span class="count">${tag.count}</span></li>`)
    .join('\n');
  return indexPage(
    {
      section: 'topics',
      path: routes.tags,
      heading: 'Topics',
      description: `Browse every topic on the ${BLOG_NAME}, from Azure and .NET to agentic AI, with post counts.`,
      items: sorted.map((tag) => ({ url: routes.tag(tag.slug), name: tag.label })),
    },
    `<ul class="topic-list">
${items}
</ul>`,
  );
}

export function archivePage(years: YearGroup[]): string {
  const sections = years
    .map(
      ({ year, cards }) => `<h2>${e(year)}</h2>
<ul class="archive-list">
${cards.map((post) => `<li>${time(post.datePublished)} <a href="${e(routes.post(post.slug))}">${e(post.title)}</a></li>`).join('\n')}
</ul>`,
    )
    .join('\n');
  return indexPage(
    {
      section: 'archive',
      path: routes.archive,
      heading: 'Archive',
      description: `Every post on the ${BLOG_NAME} by year: Azure, .NET and agentic AI engineering.`,
      items: postItems(years.flatMap((group) => group.cards)),
    },
    sections,
  );
}

export function searchPage(): string {
  return layout(
    {
      title: fitTitle('Search', BLOG_NAME),
      description: fitDescription(`Search all posts on the ${BLOG_NAME} for Azure, .NET and agentic AI topics.`),
      image: ogPath.home,
      type: 'website',
    },
    `<h1>Search the blog</h1>
<form id="${SEARCH_IDS.form}" class="search-form" role="search" action="${routes.search}" method="get">
<label for="${SEARCH_IDS.input}">Search posts</label>
<input id="${SEARCH_IDS.input}" ${SEARCH_INPUT}>
<button type="submit">Search</button>
</form>
<p id="${SEARCH_IDS.status}" role="status" aria-live="polite">Type to search all posts.</p>
<ol id="${SEARCH_IDS.results}" class="search-results"></ol>
<noscript><p>Search needs JavaScript. Browse <a href="${routes.tags}">all topics</a> or the <a href="${routes.archive}">archive</a> instead.</p></noscript>`,
    { column: 'prose', headerSearch: false, script: SEARCH_SCRIPT_PATH },
  );
}

function relatedServices(paths: string[]): string {
  const items = paths.map((p) => `<li><a href="${e(SITE_ORIGIN + p)}">${e(SERVICE_NAMES[p] ?? p)}</a></li>`).join('\n');
  return `<section class="related">
<h2>Related services</h2>
<ul>
${items}
</ul>
</section>`;
}

function breadcrumbNav(crumbs: Crumb[]): string {
  const items = crumbs
    .map(({ name, url }, index) =>
      index === crumbs.length - 1 ? `<li aria-current="page">${e(name)}</li>` : `<li><a href="${e(url)}">${e(name)}</a></li>`,
    )
    .join('\n');
  return `<nav class="crumbs" aria-label="Breadcrumb">
<ol>
${items}
</ol>
</nav>`;
}

function morePosts({ newer, older }: PostNav): string {
  if (!newer && !older) return '';
  const link = (post: PostCard, text: string) => `<a href="${e(routes.post(post.slug))}">${e(text)}</a>`;
  return `<nav class="more-posts" aria-label="More posts">
${newer ? link(newer, `← Newer: ${newer.title}`) : ''}
${older ? link(older, `Older: ${older.title} →`) : ''}
</nav>`;
}

export function postPage({ fm }: Entry, body: { html: string; words: number }, nav: PostNav): string {
  const contact = `${SITE_ORIGIN}/contact?utm_source=blog&utm_medium=referral&utm_campaign=${encodeURIComponent(fm.slug)}`;
  const modified = fm.dateModified ?? fm.datePublished;
  const { cover } = nav;
  const firstTag = nav.tags[0];
  const crumbs: Crumb[] = [
    HOME_CRUMB,
    ...(firstTag ? [{ name: firstTag.label, url: routes.tag(firstTag.slug) }] : []),
    { name: fm.title, url: routes.post(fm.slug) },
  ];
  const chips = nav.tags.map((tag) => `<li><a class="chip" href="${e(routes.tag(tag.slug))}">${e(tag.label)}</a></li>`).join('');
  const image = cover
    ? `<img class="cover" src="${e(cover.src)}" alt="${e(cover.alt)}" width="${cover.width}" height="${cover.height}" decoding="async" fetchpriority="high">`
    : '';
  const related = nav.related.slice(0, 3);
  const content = [
    breadcrumbNav(crumbs),
    `<article>
<header class="post-header">
<h1>${e(fm.title)}</h1>
<p class="meta">Published ${time(fm.datePublished)}${modified === fm.datePublished ? '' : ` · Updated ${time(modified)}`} · ${readingMinutes(body.words)} min read</p>
${chips ? `<ul class="chips">${chips}</ul>` : ''}
</header>
${image}
${body.html}
</article>`,
    relatedServices(fm.relatedServices),
    `<aside class="cta">
<p>Want help applying this to your own systems?</p>
<a class="cta-button" href="${e(contact)}">Talk to ${e(BRAND)}</a>
</aside>`,
    morePosts(nav),
    related.length > 0
      ? `<section class="related-posts">
<h2>Related posts</h2>
${grid(related, { heading: 'h3' })}
</section>`
      : '',
  ];
  return layout(
    {
      title: fitTitle(fm.seoTitle ?? fm.title, BLOG_NAME),
      description: fitDescription(fm.description),
      canonical: canonicalFor('post', fm.slug),
      image: ogPath.post(fm.slug),
      type: 'article',
      article: { published: fm.datePublished, modified, tags: nav.tags.map((tag) => tag.label) },
      jsonLd: postJsonLd(fm, `${BLOG_ORIGIN}/${ogPath.post(fm.slug)}`, {
        ...(cover ? { cover: absolute(cover.src) } : {}),
        words: body.words,
        crumbs,
      }),
    },
    content.filter(Boolean).join('\n'),
    { column: 'prose' },
  );
}

export function staticPage({ fm }: Entry, body: { html: string }): string {
  const url = canonicalFor('page', fm.slug);
  const description = fitDescription(fm.description);
  return layout(
    {
      title: fitTitle(fm.seoTitle ?? fm.title, BLOG_NAME),
      description,
      canonical: url,
      image: ogPath.page(fm.slug),
      type: 'website',
      jsonLd: webPageJsonLd({
        url,
        name: fm.title,
        description,
        type: fm.slug === 'about' ? 'AboutPage' : 'WebPage',
        crumbs: [HOME_CRUMB, { name: fm.title, url: routes.staticPage(fm.slug) }],
      }),
    },
    `<article>
<h1>${e(fm.title)}</h1>
${body.html}
</article>
${relatedServices(fm.relatedServices)}`,
    { column: 'prose' },
  );
}

export function notFoundPage(): string {
  return layout(
    { title: 'Page not found', description: 'The page you asked for does not exist on this blog.', image: ogPath.home, type: 'website' },
    `<h1>Page not found</h1>
<p><a href="/">Browse the latest posts</a></p>`,
    // Mistyped and scanned URLs must not count as page views.
    { beacon: false, column: 'prose' },
  );
}
