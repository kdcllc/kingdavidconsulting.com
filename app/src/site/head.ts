import { jsonLdForRoute } from './jsonLd';
import { SITE_NAME, SITE_ORIGIN, absoluteUrl } from './routes';
import type { SiteRoute } from './types';

export type HeadTag = {
  tag: 'title' | 'meta' | 'link' | 'script';
  attrs: Record<string, string>;
  text?: string;
};

const OG_IMAGE = `${SITE_ORIGIN}/images/logos/site-logo-large.png`;
// Pixel size of public/images/logos/site-logo-large.png.
const OG_IMAGE_WIDTH = '823';
const OG_IMAGE_HEIGHT = '543';

export const pageTitle = (route: SiteRoute): string =>
  route.title.includes('|') ? route.title : `${route.title} | ${SITE_NAME}`;

const escapeHtml = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const serializeJson = (value: object): string => JSON.stringify(value).replace(/</g, '\\u003c');

const MANAGED = { 'data-route-head': '' };

export const headTagsForRoute = (route: SiteRoute): HeadTag[] => {
  const title = pageTitle(route);
  const ogTitle = route.ogTitle ?? route.title;
  const ogDescription = route.ogDescription ?? route.description;
  const tags: HeadTag[] = [
    { tag: 'title', attrs: {}, text: title },
    { tag: 'meta', attrs: { name: 'description', content: route.description, ...MANAGED } },
    { tag: 'meta', attrs: { property: 'og:title', content: ogTitle, ...MANAGED } },
    { tag: 'meta', attrs: { property: 'og:description', content: ogDescription, ...MANAGED } },
    { tag: 'meta', attrs: { property: 'og:type', content: 'website', ...MANAGED } },
    { tag: 'meta', attrs: { property: 'og:site_name', content: SITE_NAME, ...MANAGED } },
    { tag: 'meta', attrs: { property: 'og:locale', content: 'en_US', ...MANAGED } },
    { tag: 'meta', attrs: { property: 'og:image', content: OG_IMAGE, ...MANAGED } },
    { tag: 'meta', attrs: { property: 'og:image:width', content: OG_IMAGE_WIDTH, ...MANAGED } },
    { tag: 'meta', attrs: { property: 'og:image:height', content: OG_IMAGE_HEIGHT, ...MANAGED } },
    { tag: 'meta', attrs: { name: 'twitter:card', content: 'summary_large_image', ...MANAGED } },
    { tag: 'meta', attrs: { name: 'twitter:title', content: ogTitle, ...MANAGED } },
    { tag: 'meta', attrs: { name: 'twitter:description', content: ogDescription, ...MANAGED } },
    { tag: 'meta', attrs: { name: 'twitter:image', content: OG_IMAGE, ...MANAGED } },
    { tag: 'meta', attrs: { name: 'robots', content: route.noindex ? 'noindex, follow' : 'index, follow', ...MANAGED } },
  ];
  if (!route.noindex) {
    const url = absoluteUrl(route.path);
    tags.splice(2, 0, { tag: 'link', attrs: { rel: 'canonical', href: url, ...MANAGED } });
    tags.splice(5, 0, { tag: 'meta', attrs: { property: 'og:url', content: url, ...MANAGED } });
    tags.push({
      tag: 'link',
      attrs: { rel: 'alternate', type: 'text/markdown', href: route.markdownPath, ...MANAGED },
    });
  }
  for (const entry of jsonLdForRoute(route)) {
    tags.push({ tag: 'script', attrs: { type: 'application/ld+json', ...MANAGED }, text: serializeJson(entry) });
  }
  return tags;
};

const serializeTag = (t: HeadTag): string => {
  const attrs = Object.entries(t.attrs)
    .map(([k, v]) => (v === '' ? ` ${k}=""` : ` ${k}="${escapeHtml(v)}"`))
    .join('');
  if (t.tag === 'title') return `<title>${escapeHtml(t.text ?? '')}</title>`;
  if (t.tag === 'script') return `<script${attrs}>${t.text ?? ''}</script>`;
  return `<${t.tag}${attrs}>`;
};

export const renderHeadTags = (route: SiteRoute): string => headTagsForRoute(route).map(serializeTag).join('\n');
