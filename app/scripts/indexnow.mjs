// Submits every sitemap URL of the built site to IndexNow after a production deploy.
// It first waits until the live sitemap.xml matches the built one, so the new build is being served.
// Best effort: any problem prints a `::warning::` line and the script still exits 0.
//
// Usage: node app/scripts/indexnow.mjs [--dry-run] [--dist <dir>]
//   --dry-run     print the payload and make no network call (default: off)
//   --dist <dir>  built site to read (default: app/dist, resolved from this file)
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const HOST = 'kingdavidconsulting.com';
const KEY_LOCATION = `https://${HOST}/indexnow-key.txt`;
const SITEMAP_URL = `https://${HOST}/sitemap.xml`;
const ENDPOINT = 'https://api.indexnow.org/indexnow';
export const DEFAULT_DIST = resolve(dirname(fileURLToPath(import.meta.url)), '../dist');
const POLL_ATTEMPTS = 12;
const POLL_DELAY_MS = 10_000;
// Short enough that all attempts fit inside the workflow step's 5-minute timeout.
export const POLL_TIMEOUT_MS = 5_000;
export const SUBMIT_TIMEOUT_MS = 15_000;

const XML_ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

export const parseSitemapLocs = (xml) =>
  [...xml.matchAll(/<loc>\s*([^<]*?)\s*<\/loc>/g)].map(([, loc]) =>
    loc.replace(/&(amp|lt|gt|quot|apos);/g, (_, name) => XML_ENTITIES[name]),
  );

export const buildPayload = ({ key, urls }) => ({ host: HOST, key, keyLocation: KEY_LOCATION, urlList: urls });

export const normalizeSitemap = (text) => text.replace(/\r\n/g, '\n').trim();

/** True when the URL answers 2xx with a body that passes `matches`; errors and timeouts are false. */
const isServed = async (url, matches, fetchImpl) => {
  try {
    const response = await fetchImpl(url, { signal: AbortSignal.timeout(POLL_TIMEOUT_MS) });
    return response.ok && matches(await response.text());
  } catch {
    return false;
  }
};

export const isSitemapLive = (expected, fetchImpl = fetch) =>
  isServed(SITEMAP_URL, (body) => normalizeSitemap(body) === normalizeSitemap(expected), fetchImpl);

const waitForSitemap = async (expected) => {
  for (let attempt = 1; attempt <= POLL_ATTEMPTS; attempt += 1) {
    if (await isSitemapLive(expected)) return;
    if (attempt < POLL_ATTEMPTS) await sleep(POLL_DELAY_MS);
  }
  throw new Error(`the live sitemap did not match the build after ${POLL_ATTEMPTS} attempts`);
};

const run = async (args) => {
  const distFlag = args.indexOf('--dist');
  const dist = distFlag === -1 ? DEFAULT_DIST : resolve(args[distFlag + 1] ?? '');
  const sitemap = readFileSync(resolve(dist, 'sitemap.xml'), 'utf8');
  const urls = parseSitemapLocs(sitemap);
  const key = readFileSync(resolve(dist, 'indexnow-key.txt'), 'utf8').trim();
  if (urls.length === 0) throw new Error('sitemap.xml lists no URLs');
  const payload = buildPayload({ key, urls });

  if (args.includes('--dry-run')) {
    console.log(JSON.stringify(payload, null, 2));
    return;
  }

  await waitForSitemap(sitemap);
  if (!(await isServed(KEY_LOCATION, (body) => body.trim() === key, fetch))) {
    throw new Error(`the key at ${KEY_LOCATION} is not live`);
  }
  const response = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(SUBMIT_TIMEOUT_MS),
  });
  if (response.status !== 200 && response.status !== 202) throw new Error(`the API answered ${response.status}`);
  console.log(`IndexNow accepted ${urls.length} URLs (status ${response.status}).`);
};

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    await run(process.argv.slice(2));
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.log(`::warning::IndexNow submission skipped: ${reason.replace(/[\r\n]+/g, ' ')}`);
  }
}
