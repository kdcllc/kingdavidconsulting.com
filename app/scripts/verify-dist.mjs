// Verifies the built site in app/dist (run after `npm run build`). Exits 1 naming the first failure.
// Route data is loaded from the real site modules (bundled to a scratch dir), never duplicated here.
import { access, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'vite';
import { parse } from 'node-html-parser';

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(appRoot, 'dist');
const scratch = path.join(appRoot, 'dist-verify');

const REQUIRED_BOTS = [
  'OAI-SearchBot',
  'ChatGPT-User',
  'PerplexityBot',
  'Perplexity-User',
  'Claude-SearchBot',
  'Claude-User',
  'Bingbot',
  'Googlebot',
  'DuckAssistBot',
  'Applebot',
  'GPTBot',
  'ClaudeBot',
  'Google-Extended',
  'Applebot-Extended',
  'CCBot',
  'meta-externalagent',
];

// Banned phrases from copy-brief.md (case-insensitive), plus the retired tagline. Defined once.
const BANNED_PHRASES = [
  'digital transformation',
  'unlock value',
  'holistic',
  'end-to-end solutions',
  'readiness journey',
  'cutting-edge',
  'best-in-class',
  'partner on your journey',
  'proven track record',
  'heavy technical noise',
  'Agentic AI consulting',
];
// Exact lines every REQUIRED_BOTS group of robots.txt must carry, besides "Allow: /".
const REQUIRED_ROBOTS_LINES = ['Disallow: /admin', 'Disallow: /api/', 'Content-Signal: search=yes, ai-input=yes, ai-train=yes'];
const GITHUB_URL = 'https://github.com/kdcllc';
const HERO_IMAGE = 'images/jerusalem-bg.webp';

const findBanned = (text) => BANNED_PHRASES.find((phrase) => text.toLowerCase().includes(phrase.toLowerCase()));

const fail = (message) => {
  console.error(`verify-dist: FAIL - ${message}`);
  process.exitCode = 1;
  throw Object.assign(new Error(message), { isVerifyFailure: true });
};
const check = (condition, message) => {
  if (!condition) fail(message);
};
const read = async (relative) => {
  const file = path.join(dist, relative);
  try {
    await access(file);
  } catch {
    fail(`missing file dist/${relative}`);
  }
  return readFile(file, 'utf8');
};
const exists = (relative) =>
  access(path.join(dist, relative)).then(
    () => true,
    () => false,
  );
const typesOf = (node) => [node?.['@type']].flat();
const decode = (s) =>
  s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');

async function loadSite() {
  await rm(scratch, { recursive: true, force: true });
  await build({
    root: appRoot,
    logLevel: 'error',
    build: {
      ssr: true,
      outDir: 'dist-verify',
      emptyOutDir: true,
      copyPublicDir: false,
      rollupOptions: { input: { routes: 'src/site/routes.ts', head: 'src/site/head.ts' } },
    },
  });
  const routes = await import(pathToFileURL(path.join(scratch, 'routes.js')).href);
  const head = await import(pathToFileURL(path.join(scratch, 'head.js')).href);
  return { ...routes, pageTitle: head.pageTitle };
}

async function main() {
  const { siteRoutes, CONTACT_STATUS_ROUTES, ADMIN_ROUTE, absoluteUrl, SITE_NAME, SITE_SHORT_NAME, SITE_ORIGIN, pageTitle } =
    await loadSite();
  check(siteRoutes.length > 0, 'siteRoutes is empty');
  // Stable @id of a route's WebPage-family node, as built by pageId/absoluteUrl in src/site/jsonLd.ts and routes.ts
  const pageIdFor = (route) => `${SITE_ORIGIN}${route.path === '/' ? '/' : route.path.replace(/\/$/, '')}#webpage`;

  // Route HTML
  const titles = [];
  for (const route of siteRoutes) {
    const rel = route.path === '/' ? 'index.html' : `${route.path.slice(1)}/index.html`;
    const doc = parse(await read(rel));
    const titleEls = doc.querySelectorAll('title');
    check(titleEls.length === 1, `dist/${rel}: expected exactly one <title>, found ${titleEls.length}`);
    const title = decode(titleEls[0].text);
    check(title === pageTitle(route), `dist/${rel}: title "${title}" != expected "${pageTitle(route)}"`);
    titles.push(title);
    const canon = doc.querySelectorAll('link[rel="canonical"]');
    check(canon.length === 1, `dist/${rel}: expected exactly one canonical link, found ${canon.length}`);
    check(
      canon[0].getAttribute('href') === absoluteUrl(route.path),
      `dist/${rel}: canonical "${canon[0].getAttribute('href')}" != "${absoluteUrl(route.path)}"`,
    );
    const root = doc.querySelector('#root');
    check(root, `dist/${rel}: no #root element`);
    const h1 = root.querySelector('h1');
    check(h1 && h1.text.trim().length > 0, `dist/${rel}: no non-empty <h1> inside #root`);
    check(doc.querySelectorAll('script[type="application/ld+json"]').length >= 1, `dist/${rel}: no JSON-LD script`);
    const nodes = [];
    for (const s of doc.querySelectorAll('script[type="application/ld+json"]')) {
      try {
        nodes.push(JSON.parse(s.text));
      } catch {
        fail(`dist/${rel}: invalid JSON-LD`);
      }
    }

    const orgId = `${SITE_ORIGIN}/#organization`;
    const org = nodes.find((n) => n?.['@id'] === orgId);
    check(org, `dist/${rel}: no Organization JSON-LD with @id ${orgId}`);
    check(org['@type'] === 'Organization', `dist/${rel}: Organization JSON-LD @type ${JSON.stringify(org['@type'])} != "Organization"`);
    check(
      [org.sameAs].flat().some((url) => url === GITHUB_URL),
      `dist/${rel}: Organization JSON-LD sameAs lacks ${GITHUB_URL}`,
    );
    const pageId = pageIdFor(route);
    const page = nodes.find((n) => n?.['@id'] === pageId);
    check(page, `dist/${rel}: no WebPage JSON-LD with @id ${pageId}`);
    check(
      typeof page['@type'] === 'string' && page['@type'].endsWith('Page'),
      `dist/${rel}: JSON-LD ${pageId} @type ${JSON.stringify(page['@type'])} is not a page type`,
    );
    check(
      typeof route.updated === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(route.updated),
      `dist/${rel}: route ${route.path} updated "${route.updated}" is not a YYYY-MM-DD date`,
    );
    check(
      typeof page.dateModified === 'string' && page.dateModified === route.updated,
      `dist/${rel}: JSON-LD dateModified "${page.dateModified}" != "${route.updated}"`,
    );
    for (const selector of ['meta[property="og:image:alt"]', 'meta[name="twitter:image:alt"]']) {
      check(doc.querySelector(selector)?.getAttribute('content')?.trim(), `dist/${rel}: missing or empty ${selector}`);
    }
    check(
      doc.querySelector('meta[name="robots"]')?.getAttribute('content')?.includes('max-image-preview:large'),
      `dist/${rel}: robots meta lacks max-image-preview:large`,
    );
    if (route.path === '/pricing') {
      const catalog = nodes.find((n) => typesOf(n).includes('OfferCatalog'));
      check(catalog, `dist/${rel}: no OfferCatalog JSON-LD`);
      check(
        [catalog.itemListElement].flat().some((item) => typesOf(item).includes('Offer')),
        `dist/${rel}: OfferCatalog has no Offer`,
      );
      for (const item of [catalog.itemListElement].flat()) {
        for (const spec of [item?.priceSpecification].flat()) {
          if (!typesOf(spec).includes('UnitPriceSpecification') || spec.unitText !== 'MONTH') continue;
          check(spec.unitCode === 'MON', `dist/${rel}: monthly price of "${item.name}" has unitCode "${spec.unitCode}", expected "MON"`);
        }
      }
    }
    if (route.path === '/') {
      check(
        doc.querySelector(`link[rel="preload"][as="image"][href="/${HERO_IMAGE}"]`),
        `dist/${rel}: missing preload link for /${HERO_IMAGE}`,
      );
    }
  }
  check(
    siteRoutes.some((r) => r.path === '/pricing'),
    'dist/pricing/index.html: /pricing is not in siteRoutes',
  );
  check(await exists(HERO_IMAGE), `missing file dist/${HERO_IMAGE}`);
  check(!(await exists('images/jerusalem-bg.jpg')), 'dist/images/jerusalem-bg.jpg: replaced hero image must not exist');
  check(new Set(titles).size === titles.length, 'route titles are not distinct');

  // 404
  const nf = await read('404.html');
  check(/<meta[^>]*name="robots"[^>]*content="[^"]*noindex/.test(nf), 'dist/404.html: missing noindex robots meta');
  check(nf.includes('Page not found'), 'dist/404.html: missing "Page not found" text');

  // Contact status pages (noindex, prerendered, never in the sitemap)
  check(CONTACT_STATUS_ROUTES.length > 0, 'CONTACT_STATUS_ROUTES is empty');
  for (const route of CONTACT_STATUS_ROUTES) {
    const rel = `${route.path.slice(1)}/index.html`;
    const doc = parse(await read(rel));
    check(doc.querySelectorAll('title').length === 1, `dist/${rel}: expected exactly one <title>`);
    check(/<meta[^>]*name="robots"[^>]*content="[^"]*noindex/.test(await read(rel)), `dist/${rel}: missing noindex robots meta`);
    const h1 = doc.querySelector('#root')?.querySelector('h1');
    check(h1 && h1.text.trim().length > 0, `dist/${rel}: no non-empty <h1> inside #root`);
  }

  // Private admin shell (noindex, empty #root, never in the sitemap, llms files or markdown)
  check(ADMIN_ROUTE && ADMIN_ROUTE.noindex === true, 'ADMIN_ROUTE is missing or not noindex');
  check(!siteRoutes.some((r) => r.path === ADMIN_ROUTE.path), `siteRoutes must not include ${ADMIN_ROUTE.path}`);
  const adminRel = `${ADMIN_ROUTE.path.slice(1)}/index.html`;
  const adminHtml = await read(adminRel);
  const adminDoc = parse(adminHtml);
  const adminTitles = adminDoc.querySelectorAll('title');
  check(adminTitles.length === 1, `dist/${adminRel}: expected exactly one <title>, found ${adminTitles.length}`);
  check(
    decode(adminTitles[0].text) === pageTitle(ADMIN_ROUTE),
    `dist/${adminRel}: title "${decode(adminTitles[0].text)}" != expected "${pageTitle(ADMIN_ROUTE)}"`,
  );
  check(/<meta[^>]*name="robots"[^>]*content="[^"]*noindex/.test(adminHtml), `dist/${adminRel}: missing noindex robots meta`);
  check(adminDoc.querySelectorAll('link[rel="canonical"]').length === 0, `dist/${adminRel}: must not have a canonical link`);
  const adminRoots = adminDoc.querySelectorAll('#root');
  check(adminRoots.length === 1, `dist/${adminRel}: expected exactly one #root, found ${adminRoots.length}`);
  check(adminRoots[0].innerHTML.trim() === '', `dist/${adminRel}: #root must be empty`);
  for (const md of new Set([ADMIN_ROUTE.markdownPath.slice(1), 'admin.md', 'admin/index.md'])) {
    let exists = true;
    try {
      await access(path.join(dist, md));
    } catch {
      exists = false;
    }
    check(!exists, `dist/${md}: admin markdown must not exist`);
  }
  const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const adminUrlRe = new RegExp(`${escapeRe(SITE_ORIGIN)}${escapeRe(ADMIN_ROUTE.path)}(?![\\w-])`);

  // Sitemap
  const sitemap = await read('sitemap.xml');
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => decode(m[1]));
  const expected = siteRoutes.map((r) => absoluteUrl(r.path));
  check(
    locs.length === expected.length && new Set(locs).size === locs.length,
    `dist/sitemap.xml: expected ${expected.length} distinct <loc>, found ${locs.length}`,
  );
  for (const url of expected) check(locs.includes(url), `dist/sitemap.xml: missing ${url}`);
  for (const url of locs) check(expected.includes(url), `dist/sitemap.xml: unexpected ${url}`);
  for (const route of CONTACT_STATUS_ROUTES)
    check(!locs.includes(absoluteUrl(route.path)), `dist/sitemap.xml: must not list ${route.path}`);
  check(!adminUrlRe.test(sitemap), `dist/sitemap.xml: must not list ${ADMIN_ROUTE.path}`);
  const lastmods = new Map(
    [...sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(([, entry]) => [
      decode(entry.match(/<loc>([^<]+)<\/loc>/)?.[1] ?? ''),
      entry.match(/<lastmod>([^<]*)<\/lastmod>/)?.[1],
    ]),
  );
  for (const route of siteRoutes) {
    const url = absoluteUrl(route.path);
    check(
      lastmods.get(url) === route.updated,
      `dist/sitemap.xml: <lastmod> of ${url} is "${lastmods.get(url)}", expected "${route.updated}"`,
    );
  }

  // Markdown + llms-full
  const full = await read('llms-full.txt');
  const llms = await read('llms.txt');
  check(!adminUrlRe.test(full), `dist/llms-full.txt: must not mention ${ADMIN_ROUTE.path}`);
  check(!adminUrlRe.test(llms), `dist/llms.txt: must not mention ${ADMIN_ROUTE.path}`);
  check(
    !llms.includes(`${ADMIN_ROUTE.path}.md`) && !full.includes(`${ADMIN_ROUTE.path}.md`),
    `dist/llms*.txt: must not reference ${ADMIN_ROUTE.markdownPath}`,
  );
  for (const route of siteRoutes) {
    const md = await read(route.markdownPath.slice(1));
    check(md.startsWith('# '), `dist${route.markdownPath}: does not start with a "# " title`);
    const url = absoluteUrl(route.path);
    check(md.split(/\r?\n/).includes(`URL: ${url}`), `dist${route.markdownPath}: missing "URL: ${url}"`);
    check(md.length > 200, `dist${route.markdownPath}: suspiciously short body`);
    check(!/<script|<iframe|<nav/i.test(md), `dist${route.markdownPath}: contains stripped HTML tags`);
    check(full.split(/\r?\n/).includes(`URL: ${url}`), `dist/llms-full.txt: missing canonical URL ${url}`);
    check(llms.includes(`${SITE_ORIGIN}${route.markdownPath}`), `dist/llms.txt: missing ${SITE_ORIGIN}${route.markdownPath}`);
  }

  // Generated full text and PWA manifest copy must not regress to banned phrases or the old tagline
  const bannedInFull = findBanned(full);
  check(!bannedInFull, `dist/llms-full.txt: contains banned phrase "${bannedInFull}"`);
  let manifest;
  try {
    manifest = JSON.parse(await read('manifest.webmanifest'));
  } catch (error) {
    if (error?.isVerifyFailure) throw error;
    fail('dist/manifest.webmanifest: invalid JSON');
  }
  check(manifest.name === SITE_NAME, `dist/manifest.webmanifest: name "${manifest.name}" != "${SITE_NAME}"`);
  check(manifest.short_name === SITE_SHORT_NAME, `dist/manifest.webmanifest: short_name "${manifest.short_name}" != "${SITE_SHORT_NAME}"`);
  const bannedInManifest = findBanned(String(manifest.description ?? ''));
  check(!bannedInManifest, `dist/manifest.webmanifest: description contains banned phrase "${bannedInManifest}"`);

  // robots.txt
  const robots = await read('robots.txt');
  const groups = robots.split(/\r?\n\s*\r?\n/).map((g) =>
    g
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#')),
  );
  for (const bot of REQUIRED_BOTS) {
    const group = groups.find((g) => g.some((l) => l.toLowerCase() === `user-agent: ${bot.toLowerCase()}`));
    check(group, `dist/robots.txt: no User-agent group for ${bot}`);
    check(group.includes('Allow: /'), `dist/robots.txt: ${bot} group lacks "Allow: /"`);
    check(!group.includes('Disallow: /'), `dist/robots.txt: ${bot} group has "Disallow: /"`);
    for (const line of REQUIRED_ROBOTS_LINES) check(group.includes(line), `dist/robots.txt: ${bot} group lacks "${line}"`);
  }
  check(robots.includes(`Sitemap: ${SITE_ORIGIN}/sitemap.xml`), 'dist/robots.txt: missing Sitemap line');

  // Claude connector sign-in metadata (dot folder copied from public/)
  let oauth;
  try {
    oauth = JSON.parse(await read('.well-known/oauth-authorization-server.json'));
  } catch (error) {
    if (error?.isVerifyFailure) throw error;
    fail('dist/.well-known/oauth-authorization-server.json: invalid JSON');
  }
  check(oauth.issuer === SITE_ORIGIN, `dist/.well-known/oauth-authorization-server.json: issuer must be ${SITE_ORIGIN}`);

  // IndexNow key file and the canonical Link header of each markdown mirror
  const indexNowKey = (await read('indexnow-key.txt')).trim();
  check(/^[a-f0-9]{32}$/.test(indexNowKey), 'dist/indexnow-key.txt: must hold a 32-character lowercase hex key');
  let swa;
  try {
    swa = JSON.parse(await read('staticwebapp.config.json'));
  } catch (error) {
    if (error?.isVerifyFailure) throw error;
    fail('dist/staticwebapp.config.json: invalid JSON');
  }
  for (const route of siteRoutes) {
    const link = `<${absoluteUrl(route.path)}>; rel="canonical"`;
    check(
      swa.routes?.some((r) => r.route === route.markdownPath && r.headers?.Link === link),
      `dist/staticwebapp.config.json: no canonical Link header for ${route.markdownPath}`,
    );
  }

  console.log(
    `verify-dist: OK - ${siteRoutes.length} routes, 404, admin shell, sitemap, markdown, llms-full.txt, llms.txt, robots.txt (${REQUIRED_BOTS.length} bots, Disallow, Content-Signal), OAuth metadata, Organization and dateModified JSON-LD, OfferCatalog, MON unit code, image alt, robots meta, hero preload, sitemap lastmod, IndexNow key, markdown canonical headers`,
  );
}

try {
  await main();
} catch (error) {
  // fail() already printed its own FAIL line; anything else is unexpected and must not be swallowed
  if (!error?.isVerifyFailure) {
    console.error(`verify-dist: FAIL - unexpected error: ${error instanceof Error ? error.message : String(error)}`);
  }
  process.exitCode = 1;
} finally {
  await rm(scratch, { recursive: true, force: true });
}
