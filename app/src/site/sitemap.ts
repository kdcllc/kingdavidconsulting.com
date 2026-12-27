import { absoluteUrl } from './routes';
import type { SiteRoute } from './types';

const escapeXml = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

/** Renders sitemap.xml for the given routes. Each `<lastmod>` is the route's own `updated` date, so rendering stays deterministic. */
export const renderSitemapXml = (routes: SiteRoute[]): string => {
  const entries = routes
    .filter((route) => !route.noindex)
    .map(
      (route) =>
        `  <url>\n    <loc>${escapeXml(absoluteUrl(route.path))}</loc>\n    <lastmod>${route.updated}</lastmod>\n    <changefreq>${route.sitemap.changefreq}</changefreq>\n    <priority>${route.sitemap.priority.toFixed(1)}</priority>\n  </url>`,
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
};
