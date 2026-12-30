import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import App from './App.tsx';
import { preloadAllRoutes } from './routeModules.ts';
export { routePageModules } from './routeModules.ts';
import { RouteHead } from './utils/seo.tsx';

// Page chunks are loaded before any importer can call render(), which stays synchronous.
await preloadAllRoutes();

/** Renders the app for `url` to an HTML string (used by scripts/prerender.mjs). */
export function render(url: string): string {
  return renderToString(
    <StaticRouter location={url}>
      <RouteHead />
      <App />
    </StaticRouter>,
  );
}

export { siteRoutes, CONTACT_STATUS_ROUTES, NOT_FOUND_ROUTE, ADMIN_ROUTE, SITE_ORIGIN, SITE_NAME } from './site/routes.ts';
export { renderHeadTags } from './site/head.ts';
export { renderSitemapXml } from './site/sitemap.ts';
export { htmlToMarkdown } from './site/markdown.ts';
