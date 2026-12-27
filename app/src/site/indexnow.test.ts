// @vitest-environment node
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  buildPayload,
  DEFAULT_DIST,
  isSitemapLive,
  normalizeSitemap,
  parseSitemapLocs,
  POLL_TIMEOUT_MS,
  SUBMIT_TIMEOUT_MS,
} from '../../scripts/indexnow.mjs';
import { absoluteUrl, siteRoutes } from './routes';
import { renderSitemapXml } from './sitemap';

const appDir = resolve(import.meta.dirname, '../..');
const script = join(appDir, 'scripts/indexnow.mjs');
const KEY = 'a'.repeat(32);
const URLS = ['https://kingdavidconsulting.com/', 'https://kingdavidconsulting.com/about'];
const SITEMAP_URL = 'https://kingdavidconsulting.com/sitemap.xml';
const SITEMAP = `<urlset>\n${URLS.map((url) => `<url><loc>${url}</loc></url>`).join('\n')}\n</urlset>\n`;
const PAYLOAD = {
  host: 'kingdavidconsulting.com',
  key: KEY,
  keyLocation: 'https://kingdavidconsulting.com/indexnow-key.txt',
  urlList: URLS,
};

let tmp: string;

beforeAll(() => {
  tmp = mkdtempSync(join(tmpdir(), 'indexnow-'));
  writeFileSync(join(tmp, 'sitemap.xml'), SITEMAP);
  writeFileSync(join(tmp, 'indexnow-key.txt'), `${KEY}\n`);
});

afterAll(() => rmSync(tmp, { recursive: true, force: true }));

// Every run replaces fetch in the child process, so no test can reach the network.
// Timers resolve at once so the poll loop does not wait 10 s per attempt.
// Each FETCH line ends with the milliseconds of the AbortSignal.timeout() that made its signal.
const runScript = (args: string[], { keyBody = KEY, sitemapBody = SITEMAP, status = 200 } = {}) => {
  const preload = join(tmp, 'fake-network.mjs');
  writeFileSync(
    preload,
    `import timers from 'node:timers/promises';
import { syncBuiltinESMExports } from 'node:module';
timers.setTimeout = async () => {};
syncBuiltinESMExports();
const timeout = AbortSignal.timeout.bind(AbortSignal);
const timeouts = new WeakMap();
AbortSignal.timeout = (ms) => {
  const signal = timeout(ms);
  timeouts.set(signal, ms);
  return signal;
};
globalThis.fetch = async (url, init = {}) => {
  console.log('FETCH ' + (init.method ?? 'GET') + ' ' + url + ' ' + JSON.stringify(init.headers ?? {}) + ' ' + JSON.stringify(init.body ?? null) + ' timeout=' + timeouts.get(init.signal));
  if (init.method === 'POST') return new Response(null, { status: ${status} });
  return new Response(url === ${JSON.stringify(SITEMAP_URL)} ? ${JSON.stringify(sitemapBody)} : ${JSON.stringify(keyBody)});
};
`,
  );
  const result = spawnSync(process.execPath, ['--import', pathToFileURL(preload).href, script, ...args], {
    encoding: 'utf8',
  });
  return { status: result.status, stdout: result.stdout };
};

describe('IndexNow key and payload', () => {
  it('publishes a 32-character lowercase hex key and nothing else', () => {
    expect(readFileSync(join(appDir, 'public/indexnow-key.txt'), 'utf8')).toMatch(/^[a-f0-9]{32}\n?$/);
  });

  it('parses every indexable route URL out of the sitemap', () => {
    const expected = siteRoutes.filter((route) => !route.noindex).map((route) => absoluteUrl(route.path));
    expect(expected.length).toBeGreaterThan(0);
    expect(parseSitemapLocs(renderSitemapXml(siteRoutes))).toEqual(expected);
  });

  it('decodes XML entities in URLs', () => {
    expect(parseSitemapLocs('<loc>https://example.com/?a=1&amp;b=&amp;lt;</loc>')).toEqual(['https://example.com/?a=1&b=&lt;']);
  });

  it('builds the payload for the site host', () => {
    expect(buildPayload({ key: KEY, urls: URLS })).toEqual(PAYLOAD);
  });
});

describe('IndexNow script', () => {
  it('--dry-run prints the payload without a network call', () => {
    const { status, stdout } = runScript(['--dry-run', '--dist', tmp]);
    expect(status).toBe(0);
    expect(JSON.parse(stdout)).toEqual(PAYLOAD);
  });

  it('warns and exits 0 when there is no dist', () => {
    const { status, stdout } = runScript(['--dist', join(tmp, 'missing')]);
    expect(status).toBe(0);
    expect(stdout).toMatch(/^::warning::.*ENOENT/);
  });

  it.each([200, 202])('submits the payload once the build and key are live and accepts %i', (code) => {
    const { status, stdout } = runScript(['--dist', tmp], { status: code });
    expect(status).toBe(0);
    expect(stdout).toContain(`FETCH GET ${PAYLOAD.keyLocation} `);
    expect(stdout).toContain(
      `FETCH POST https://api.indexnow.org/indexnow {"Content-Type":"application/json; charset=utf-8"} ${JSON.stringify(JSON.stringify(PAYLOAD))}`,
    );
    expect(stdout).toContain('accepted 2 URLs');
    expect(stdout).not.toContain('::warning::');
  });

  it('warns and exits 0 when the API rejects the submission', () => {
    const { status, stdout } = runScript(['--dist', tmp], { status: 422 });
    expect(status).toBe(0);
    expect(stdout).toMatch(/::warning::.*422/);
  });

  it('gives up after 12 polls without submitting when the live sitemap never matches the build', () => {
    const { status, stdout } = runScript(['--dist', tmp], { sitemapBody: '<urlset></urlset>' });
    expect(status).toBe(0);
    expect(stdout.match(/FETCH GET/g)).toHaveLength(12);
    expect(stdout.match(new RegExp(`FETCH GET ${SITEMAP_URL} `, 'g'))).toHaveLength(12);
    expect(stdout).not.toContain('FETCH POST');
    expect(stdout).toContain('::warning::IndexNow submission skipped: the live sitemap did not match the build after 12 attempts');
  });

  it('checks the key once and does not submit when it is not live', () => {
    const { status, stdout } = runScript(['--dist', tmp], { keyBody: 'old deploy' });
    expect(status).toBe(0);
    expect(stdout.match(new RegExp(`FETCH GET ${PAYLOAD.keyLocation} `, 'g'))).toHaveLength(1);
    expect(stdout).not.toContain('FETCH POST');
    expect(stdout).toContain(`::warning::IndexNow submission skipped: the key at ${PAYLOAD.keyLocation} is not live`);
  });

  it('gives each poll and key fetch 5 s and the submission 15 s', () => {
    const { stdout } = runScript(['--dist', tmp]);
    const calls = [...stdout.matchAll(/^FETCH (\S+) (\S+) .* timeout=(\S+)$/gm)].map(([, ...call]) => call);
    expect(calls).toEqual([
      ['GET', SITEMAP_URL, '5000'],
      ['GET', PAYLOAD.keyLocation, '5000'],
      ['POST', 'https://api.indexnow.org/indexnow', '15000'],
    ]);
  });
});

describe('IndexNow sitemap poll', () => {
  const serving = (body: string, status = 200) => vi.fn<typeof fetch>(async () => new Response(body, { status }));

  it('defaults to app/dist and pins both timeouts', () => {
    expect(DEFAULT_DIST.replaceAll('\\', '/')).toMatch(/\/app\/dist$/);
    expect(POLL_TIMEOUT_MS).toBe(5000);
    expect(SUBMIT_TIMEOUT_MS).toBe(15000);
  });

  it('fetches the live sitemap with a signal from AbortSignal.timeout(5000)', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout');
    try {
      const fetchImpl = serving(SITEMAP);
      await isSitemapLive(SITEMAP, fetchImpl);
      expect(timeout).toHaveBeenCalledExactlyOnceWith(5000);
      expect(fetchImpl).toHaveBeenCalledExactlyOnceWith(SITEMAP_URL, { signal: timeout.mock.results[0]?.value });
    } finally {
      timeout.mockRestore();
    }
  });

  it('counts a sitemap that differs only in CRLF and outer whitespace as live', async () => {
    const served = `\n ${SITEMAP.replaceAll('\n', '\r\n')} `;
    expect(served).not.toBe(SITEMAP);
    expect(normalizeSitemap(served)).toBe(SITEMAP.trim());
    await expect(isSitemapLive(SITEMAP, serving(served))).resolves.toBe(true);
  });

  it('uses the global fetch when none is passed', async () => {
    const fetchImpl = serving(SITEMAP);
    vi.stubGlobal('fetch', fetchImpl);
    try {
      await expect(isSitemapLive(SITEMAP)).resolves.toBe(true);
      expect(fetchImpl).toHaveBeenCalledOnce();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('is not live when the sitemap differs or the answer is not ok', async () => {
    await expect(isSitemapLive(SITEMAP, serving(SITEMAP.replace('/about', '/old')))).resolves.toBe(false);
    await expect(isSitemapLive(SITEMAP, serving(SITEMAP, 503))).resolves.toBe(false);
  });

  it('is not live when the fetch rejects', async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockRejectedValue(new Error('offline'));
    await expect(isSitemapLive(SITEMAP, fetchImpl)).resolves.toBe(false);
    expect(fetchImpl).toHaveBeenCalledOnce();
  });
});

describe('deploy workflow', () => {
  const workflow = readFileSync(join(appDir, '../.github/workflows/deploy.yml'), 'utf8');
  const steps = workflow.split(/^ {6}- name: /m).slice(1);
  const indexOfStep = (name: string) => steps.findIndex((step) => step.startsWith(`${name}\n`));

  it('notifies IndexNow right after the site deploy, without being able to fail it', () => {
    const deploy = indexOfStep('Deploy to Azure Static Web Apps');
    expect(deploy).toBeGreaterThan(-1);
    expect(indexOfStep('Notify IndexNow')).toBe(deploy + 1);
    const lines = (steps[deploy + 1] ?? '').split('\n').map((line) => line.trim());
    expect(lines.filter((line) => line && !line.startsWith('#'))).toEqual([
      'Notify IndexNow',
      'run: node app/scripts/indexnow.mjs',
      'continue-on-error: true',
      'timeout-minutes: 5',
    ]);
    expect(steps[deploy + 1]).not.toContain('${{');
  });
});
