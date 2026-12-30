// Build-time prerender: run after `vite build`. Renders every siteRoute to static HTML.
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'vite';
import { addModulePreload, assertTemplate, composePage, llmsFullText, renderTitle, routeHtmlFile } from './prerender-lib.mjs';

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(appRoot, 'dist');
const distSsr = path.join(appRoot, 'dist-ssr');

const fail = (message) => {
  console.error(`prerender: ${message}`);
  process.exitCode = 1;
  const error = new Error(message);
  error.reported = true;
  throw error;
};

// Report an error thrown by a lib helper the same way as any other build failure.
const orFail = (step) => {
  try {
    return step();
  } catch (error) {
    return fail(error.message);
  }
};

await rm(distSsr, { recursive: true, force: true });
await build({
  root: appRoot,
  logLevel: 'warn',
  build: { ssr: 'src/entry-server.tsx', outDir: 'dist-ssr', emptyOutDir: true, copyPublicDir: false },
});

try {
  const entry = await import(pathToFileURL(path.join(distSsr, 'entry-server.js')).href);
  const {
    render,
    siteRoutes,
    CONTACT_STATUS_ROUTES,
    NOT_FOUND_ROUTE,
    ADMIN_ROUTE,
    SITE_NAME,
    SITE_ORIGIN,
    renderHeadTags,
    renderSitemapXml,
    htmlToMarkdown,
    routePageModules,
  } = entry;

  const template = await readFile(path.join(dist, 'index.html'), 'utf8');
  orFail(() => assertTemplate(template));

  const assets = routePageModules ? await readdir(path.join(dist, 'assets')) : [];

  const compose = (route, html) => {
    const page = composePage(template, renderHeadTags(route), html);
    const moduleName = routePageModules?.[route.path];
    return moduleName ? orFail(() => addModulePreload(page, assets, moduleName)) : page;
  };

  const markdownDocs = [];

  for (const route of siteRoutes) {
    let html;
    try {
      html = render(route.path);
    } catch (error) {
      console.error(error);
      fail(`route ${route.path} failed to render: ${error instanceof Error ? error.message : error}`);
    }
    const file = routeHtmlFile(dist, route.path);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, compose(route, html));

    const title = orFail(() => renderTitle(renderHeadTags(route)));
    const markdown = htmlToMarkdown(html, {
      url: `${SITE_ORIGIN}${route.path === '/' ? '/' : route.path}`,
      title,
      description: route.description,
    });
    const mdFile = path.join(dist, route.markdownPath);
    await mkdir(path.dirname(mdFile), { recursive: true });
    await writeFile(mdFile, markdown);
    markdownDocs.push(markdown);
  }

  // Noindex status pages: HTML only (no markdown, sitemap or llms entry).
  for (const route of CONTACT_STATUS_ROUTES) {
    let html;
    try {
      html = render(route.path);
    } catch (error) {
      console.error(error);
      fail(`status route ${route.path} failed to render: ${error instanceof Error ? error.message : error}`);
    }
    const file = routeHtmlFile(dist, route.path);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, compose(route, html));
  }

  // Private admin shell: noindex head and an empty #root (the client mounts it with createRoot).
  // There is no SWA navigation fallback, so this file must exist. No markdown, sitemap or llms entry.
  if (!ADMIN_ROUTE?.noindex) fail('ADMIN_ROUTE is missing or not noindex');
  const adminFile = routeHtmlFile(dist, ADMIN_ROUTE.path);
  await mkdir(path.dirname(adminFile), { recursive: true });
  await writeFile(adminFile, compose(ADMIN_ROUTE, ''));

  let notFoundHtml;
  try {
    notFoundHtml = render('/__not-found__');
  } catch (error) {
    console.error(error);
    fail(`not-found page failed to render: ${error instanceof Error ? error.message : error}`);
  }
  await writeFile(path.join(dist, '404.html'), compose(NOT_FOUND_ROUTE, notFoundHtml));

  await writeFile(path.join(dist, 'sitemap.xml'), renderSitemapXml(siteRoutes));

  const header = `# ${SITE_NAME}\n\n> Senior Azure and AI engineers who embed with your team and ship production systems in .NET, Python, Rust and TypeScript. Full text of every public page follows, one section per page, in site order.\n\nSite: ${SITE_ORIGIN}/\n`;
  await writeFile(path.join(dist, 'llms-full.txt'), llmsFullText(header, markdownDocs));

  console.log(
    `prerender: wrote ${siteRoutes.length} routes, ${CONTACT_STATUS_ROUTES.length} status pages, admin shell, 404.html, sitemap.xml, markdown, llms-full.txt`,
  );
} catch (error) {
  process.exitCode = 1;
  if (!error?.reported) console.error(error);
} finally {
  await rm(distSsr, { recursive: true, force: true });
}
