import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page, Route } from '@playwright/test';

// The beacon ignores localhost, so Chromium resolves the production hosts to the two local
// servers. Nothing leaves the machine: /api/hit is answered here and other hosts are aborted.
const MAIN = 'kingdavidconsulting.com';
const BLOG = 'tech.kingdavidconsulting.com';
const SEARCH_INDEX = new URL('../../blog/dist/search-index.json', import.meta.url);

// Read inside each test: the web server builds the blog after this file is first loaded.
function articlePath(): string {
  const [first] = JSON.parse(readFileSync(SEARCH_INDEX, 'utf8')) as { url: string }[];
  if (!first) throw new Error('The built blog has no published post.');
  return first.url;
}

test.use({
  launchOptions: {
    args: [
      `--host-resolver-rules=MAP ${MAIN} 127.0.0.1:4318, MAP ${BLOG} 127.0.0.1:4319`,
      // navigator.webdriver is false, as for real visitors; otherwise no beacon is sent.
      '--disable-blink-features=AutomationControlled',
    ],
  },
});

test.skip(({ isMobile }) => isMobile, 'The beacon does not depend on the viewport.');

type Hit = { url: string; body: Record<string, unknown> };

async function mockNetwork(page: Page): Promise<Hit[]> {
  const hits: Hit[] = [];
  // Routes registered later win.
  await page.route('**/*', (route: Route) => {
    const url = new URL(route.request().url());
    return [MAIN, BLOG, 'localhost'].includes(url.hostname) ? route.continue() : route.abort();
  });
  // The blog links to the main site with https://, which the plain local server cannot answer.
  await page.route(`https://${MAIN}/**`, async (route) => {
    const url = new URL(route.request().url());
    const response = await route.fetch({ url: `http://127.0.0.1:4318${url.pathname}${url.search}` });
    await route.fulfill({ response });
  });
  await page.route('**/*.clarity.ms/**', (route) => route.abort());
  await page.route(
    (url) => url.pathname === '/api/hit',
    async (route) => {
      hits.push({ url: route.request().url(), body: route.request().postDataJSON() as Record<string, unknown> });
      await route.fulfill({ status: 204 });
    },
  );
  return hits;
}

// Lets a late or duplicate beacon arrive before the count is asserted.
async function settle(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(500);
}

async function expectHits(page: Page, hits: Hit[], count: number): Promise<void> {
  await expect.poll(() => hits.length).toBeGreaterThanOrEqual(count);
  await settle(page);
  expect(hits).toHaveLength(count);
}

test('a blog article landing sends one beacon with its path', async ({ page }) => {
  const hits = await mockNetwork(page);
  const article = articlePath();
  await page.goto(`http://${BLOG}${article}`);
  await expectHits(page, hits, 1);
  expect(hits[0]?.url).toBe(`https://${MAIN}/api/hit`);
  expect(hits[0]?.body.p).toBe(article);
});

test('a main-site page sends one beacon with its path', async ({ page }) => {
  const hits = await mockNetwork(page);
  await page.goto(`http://${MAIN}/services`);
  await expectHits(page, hits, 1);
  expect(hits[0]?.url).toBe(`http://${MAIN}/api/hit`);
  expect(hits[0]?.body.p).toBe('/services');
});

test('an in-app navigation sends a second beacon for the new path', async ({ page }) => {
  const hits = await mockNetwork(page);
  await page.goto(`http://${MAIN}/services`);
  await expectHits(page, hits, 1);
  await page.locator('footer a[href="/contact"]').first().click();
  await expect(page).toHaveURL(`http://${MAIN}/contact`);
  await expectHits(page, hits, 2);
  expect(hits[1]?.body.p).toBe('/contact');
});

test('a ?ref= link sends it as rf', async ({ page }) => {
  const hits = await mockNetwork(page);
  await page.goto(`http://${BLOG}${articlePath()}`);
  await expectHits(page, hits, 1);
  // No published page carries a ?ref= link, so one is added to the blog page and clicked.
  await page.evaluate((href) => {
    const link = document.createElement('a');
    link.href = href;
    link.textContent = 'Newsletter link';
    document.querySelector('main')!.prepend(link);
  }, `https://${MAIN}/services?ref=newsletter`);
  await page.getByRole('link', { name: 'Newsletter link' }).click();
  await expect(page).toHaveURL(`https://${MAIN}/services?ref=newsletter`);
  await expectHits(page, hits, 2);
  expect(hits[1]?.body).toMatchObject({ p: '/services', rf: 'newsletter' });
});

test('the admin area sends no beacon', async ({ page }) => {
  const hits = await mockNetwork(page);
  await page.goto(`http://${MAIN}/admin`);
  await expect(page.getByRole('heading').first()).toBeVisible();
  await settle(page);
  expect(await page.evaluate(() => navigator.webdriver)).toBe(false);
  expect(hits).toHaveLength(0);
});

test('localhost sends no beacon', async ({ page }) => {
  const hits = await mockNetwork(page);
  await page.goto('/services');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await settle(page);
  expect(await page.evaluate(() => navigator.webdriver)).toBe(false);
  expect(hits).toHaveLength(0);
});

test('a link from a blog article to the main site carries the blog as referrer', async ({ page }) => {
  const hits = await mockNetwork(page);
  await page.goto(`http://${BLOG}${articlePath()}`);
  await expectHits(page, hits, 1);
  await page.locator(`a[href^="https://${MAIN}"]:visible`).first().click();
  await expect(page).toHaveURL(new RegExp(`^https://${MAIN.replaceAll('.', '\\.')}`));
  await expectHits(page, hits, 2);
  const main = hits[1]!;
  expect(main.url).toBe(`https://${MAIN}/api/hit`);
  expect(new URL(String(main.body.r)).hostname).toBe(BLOG);
});
