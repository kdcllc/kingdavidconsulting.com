// Verifies the built site in app/dist (run after `npm run build`). Exits 1 naming the first failure.
// Route data is loaded from the real site modules (bundled to a scratch dir), never duplicated here.
import { access, readdir, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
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

const MAX_H1_WORDS = 12;
const MIN_INBOUND_LINKS = 2;
const OG_SIZE = { width: 1200, height: 630 };
const MAX_OG_BYTES = 200 * 1024;
const MAX_HOME_OG_BYTES = 300 * 1024;
const MAX_ENTRY_GZIP_BYTES = 105 * 1024;
const MAX_INITIAL_GZIP_BYTES = 120 * 1024;
const HOME_OG_IMAGE = '/images/og-default.png';
const PNG_SIGNATURE = '89504e470d0a1a0a';
const TITLE_SUFFIX = '| King David Consulting';
const CONTACT_CANONICAL = 'https://kingdavidconsulting.com/contact';
// Literal on purpose: a route dropped from the registry would otherwise drop out of every registry-driven check.
const REQUIRED_NEW_ROUTES = ['/forward-deployed-engineer', '/fde-vs-staff-augmentation', '/sample-deliverables', '/for-microsoft-partners'];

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
// The share image a page declares must be a 1200x630 PNG in dist; size and dimensions come from the file itself.
const checkOgImage = async (doc, route, rel, origin) => {
  const image = doc.querySelector('meta[property="og:image"]')?.getAttribute('content') ?? '';
  check(image.startsWith(`${origin}/`), `dist/${rel}: og:image "${image}" is not an absolute ${origin} URL`);
  const imagePath = image.slice(origin.length);
  const isHome = route.path === '/';
  check(
    isHome ? imagePath === HOME_OG_IMAGE : imagePath !== HOME_OG_IMAGE,
    `dist/${rel}: og:image "${imagePath}" ${isHome ? `must be ${HOME_OG_IMAGE}` : 'must be a page-specific image'}`,
  );
  check(await exists(imagePath.slice(1)), `dist/${rel}: og:image file dist${imagePath} does not exist`);
  const bytes = await readFile(path.join(dist, imagePath));
  check(bytes.length >= 24 && bytes.toString('hex', 0, 8) === PNG_SIGNATURE, `dist${imagePath}: og:image is not a PNG`);
  check(bytes.toString('latin1', 12, 16) === 'IHDR', `dist${imagePath}: og:image has no IHDR chunk`);
  const width = bytes.readUInt32BE(16);
  const height = bytes.readUInt32BE(20);
  check(
    width === OG_SIZE.width && height === OG_SIZE.height,
    `dist${imagePath}: og:image is ${width}x${height}, expected ${OG_SIZE.width}x${OG_SIZE.height}`,
  );
  const limit = isHome ? MAX_HOME_OG_BYTES : MAX_OG_BYTES;
  check(bytes.length <= limit, `dist${imagePath}: og:image is ${bytes.length} bytes, limit ${limit}`);
};
// Site paths the <main> of a page links to, without query, hash or trailing slash.
const mainLinkTargets = (doc, pageUrl, origin) =>
  doc
    .querySelectorAll('main a[href]')
    .map((a) => new URL(a.getAttribute('href'), pageUrl))
    .filter((url) => url.origin === origin)
    .map((url) => url.pathname.replace(/(?<=.)\/$/, ''));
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
  const inbound = new Map(siteRoutes.map((r) => [r.path, new Set()]));
  for (const route of siteRoutes) {
    const rel = route.path === '/' ? 'index.html' : `${route.path.slice(1)}/index.html`;
    const doc = parse(await read(rel));
    const titleEls = doc.querySelectorAll('title');
    check(titleEls.length === 1, `dist/${rel}: expected exactly one <title>, found ${titleEls.length}`);
    const title = decode(titleEls[0].text);
    check(title.endsWith(TITLE_SUFFIX), `dist/${rel}: title "${title}" does not end with "${TITLE_SUFFIX}"`);
    check(title === pageTitle(route), `dist/${rel}: title "${title}" != expected "${pageTitle(route)}"`);
    titles.push(title);
    const canon = doc.querySelectorAll('link[rel="canonical"]');
    check(canon.length === 1, `dist/${rel}: expected exactly one canonical link, found ${canon.length}`);
    if (route.path === '/contact') {
      check(
        canon[0].getAttribute('href') === CONTACT_CANONICAL,
        `dist/${rel}: contact canonical "${canon[0].getAttribute('href')}" must be exactly "${CONTACT_CANONICAL}"`,
      );
    }
    check(
      canon[0].getAttribute('href') === absoluteUrl(route.path),
      `dist/${rel}: canonical "${canon[0].getAttribute('href')}" != "${absoluteUrl(route.path)}"`,
    );
    const root = doc.querySelector('#root');
    check(root, `dist/${rel}: no #root element`);
    const h1 = root.querySelector('h1');
    check(h1 && h1.text.trim().length > 0, `dist/${rel}: no non-empty <h1> inside #root`);
    const h1Count = doc.querySelectorAll('h1').length;
    check(h1Count === 1, `dist/${rel}: expected exactly one <h1>, found ${h1Count}`);
    const h1Words = h1.text.trim().split(/\s+/).length;
    check(h1Words <= MAX_H1_WORDS, `dist/${rel}: <h1> has ${h1Words} words, limit ${MAX_H1_WORDS}`);
    for (const target of mainLinkTargets(doc, absoluteUrl(route.path), SITE_ORIGIN)) {
      if (target !== route.path) inbound.get(target)?.add(route.path);
    }
    await checkOgImage(doc, route, rel, SITE_ORIGIN);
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
      const alt = doc.querySelector(selector)?.getAttribute('content')?.trim();
      check(alt, `dist/${rel}: missing or empty ${selector}`);
      if (route.path === '/') continue;
      const ogTitle = doc.querySelector('meta[property="og:title"]')?.getAttribute('content')?.trim();
      check(ogTitle && alt.includes(ogTitle), `dist/${rel}: ${selector} "${alt}" does not contain og:title "${ogTitle}"`);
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
  // The home page is exempt: the navbar logo links to it from every page.
  for (const [target, sources] of inbound) {
    check(
      target === '/' || sources.size >= MIN_INBOUND_LINKS,
      `${target}: linked from the <main> of ${sources.size} other indexable page(s), need ${MIN_INBOUND_LINKS}`,
    );
  }

  // Every prerendered page: one stylesheet, and no preload competing for the small navbar logo
  const htmlFiles = (await readdir(dist, { recursive: true })).filter((file) => file.endsWith('.html'));
  for (const rel of htmlFiles) {
    const doc = parse(await read(rel));
    const stylesheets = doc.querySelectorAll('link[rel="stylesheet"]').length;
    check(stylesheets === 1, `dist/${rel}: expected exactly one stylesheet link, found ${stylesheets}`);
    check(
      !doc
        .querySelectorAll('link[rel="preload"]')
        .some((l) => `${l.getAttribute('href')} ${l.getAttribute('imagesrcset')}`.includes('site-logo-small.png')),
      `dist/${rel}: must not preload site-logo-small.png`,
    );
  }

  // Entry chunk budget
  const entrySrc = parse(await read('index.html'))
    .querySelector('script[type="module"][src]')
    ?.getAttribute('src');
  check(entrySrc, 'dist/index.html: no module entry script');
  const entryGzip = gzipSync(await read(entrySrc.slice(1))).length;
  check(entryGzip <= MAX_ENTRY_GZIP_BYTES, `dist${entrySrc}: entry script is ${entryGzip} bytes gzip, limit ${MAX_ENTRY_GZIP_BYTES}`);

  // Everything a page downloads before it can run: the entry script and that page's module preloads
  const sizes = new Map();
  const gzipSize = async (href) => {
    if (!sizes.has(href)) sizes.set(href, gzipSync(await read(href.slice(1))).length);
    return sizes.get(href);
  };
  let largest = { page: '', bytes: 0 };
  for (const route of siteRoutes) {
    const rel = route.path === '/' ? 'index.html' : `${route.path.slice(1)}/index.html`;
    const doc = parse(await read(rel));
    const scripts = [
      doc.querySelector('script[type="module"][src]')?.getAttribute('src'),
      ...doc.querySelectorAll('link[rel="modulepreload"]').map((l) => l.getAttribute('href')),
    ];
    check(scripts[0], `dist/${rel}: no module entry script`);
    let bytes = 0;
    for (const href of new Set(scripts)) bytes += await gzipSize(href);
    check(
      bytes <= MAX_INITIAL_GZIP_BYTES,
      `dist/${rel}: entry script and modulepreloads total ${bytes} bytes gzip, limit ${MAX_INITIAL_GZIP_BYTES}`,
    );
    if (bytes > largest.bytes) largest = { page: rel, bytes };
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
  const fullLines = (await read('llms-full.txt')).split(/\r?\n/);
  for (const newPath of REQUIRED_NEW_ROUTES) {
    const url = absoluteUrl(newPath);
    check(sitemap.includes(`<loc>${url}</loc>`), `dist/sitemap.xml: required route ${newPath} is missing`);
    check(fullLines.includes(`URL: ${url}`), `dist/llms-full.txt: required route ${newPath} is missing`);
  }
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

  console.log(`verify-dist: largest initial JS ${largest.bytes} bytes gzip (dist/${largest.page})`);
  console.log(
    `verify-dist: OK - ${siteRoutes.length} routes, 404, admin shell, sitemap, markdown, llms-full.txt, llms.txt, robots.txt (${REQUIRED_BOTS.length} bots, Disallow, Content-Signal), OAuth metadata, Organization and dateModified JSON-LD, OfferCatalog, MON unit code, image alt, robots meta, hero preload, sitemap lastmod, IndexNow key, markdown canonical headers, H1, inbound links, OG images, entry budget, initial JS budget, logo preload, single stylesheet, title suffix, contact canonical, new routes`,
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
