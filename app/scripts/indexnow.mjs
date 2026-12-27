// Submits every sitemap URL of the built site to IndexNow after a production deploy.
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
const ENDPOINT = 'https://api.indexnow.org/indexnow';
const DEFAULT_DIST = resolve(dirname(fileURLToPath(import.meta.url)), '../dist');
const POLL_ATTEMPTS = 12;
const POLL_DELAY_MS = 10_000;
// Short enough that all attempts fit inside the workflow step's 5-minute timeout.
const POLL_TIMEOUT_MS = 5_000;
const SUBMIT_TIMEOUT_MS = 15_000;

const XML_ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

export const parseSitemapLocs = (xml) =>
  [...xml.matchAll(/<loc>\s*([^<]*?)\s*<\/loc>/g)].map(([, loc]) =>
    loc.replace(/&(amp|lt|gt|quot|apos);/g, (_, name) => XML_ENTITIES[name]),
  );

export const buildPayload = ({ key, urls }) => ({ host: HOST, key, keyLocation: KEY_LOCATION, urlList: urls });

const isKeyLive = async (key) => {
  try {
    const response = await fetch(KEY_LOCATION, { signal: AbortSignal.timeout(POLL_TIMEOUT_MS) });
    return response.ok && (await response.text()).trim() === key;
  } catch {
    return false;
  }
};

const waitForKey = async (key) => {
  for (let attempt = 1; attempt <= POLL_ATTEMPTS; attempt += 1) {
    if (await isKeyLive(key)) return;
    if (attempt < POLL_ATTEMPTS) await sleep(POLL_DELAY_MS);
  }
  throw new Error(`the key at ${KEY_LOCATION} did not go live after ${POLL_ATTEMPTS} attempts`);
};

const run = async (args) => {
  const distFlag = args.indexOf('--dist');
  const dist = distFlag === -1 ? DEFAULT_DIST : resolve(args[distFlag + 1] ?? '');
  const urls = parseSitemapLocs(readFileSync(resolve(dist, 'sitemap.xml'), 'utf8'));
  const key = readFileSync(resolve(dist, 'indexnow-key.txt'), 'utf8').trim();
  if (urls.length === 0) throw new Error('sitemap.xml lists no URLs');
  const payload = buildPayload({ key, urls });

  if (args.includes('--dry-run')) {
    console.log(JSON.stringify(payload, null, 2));
    return;
  }

  await waitForKey(key);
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
