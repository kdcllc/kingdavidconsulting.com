import { expect, test } from '@playwright/test';

// The prerendered HTML alone, as a crawler gets it.
test.use({ javaScriptEnabled: false });

const ORIGIN = 'https://kingdavidconsulting.com';

test.beforeEach(async ({ page }) => {
  await page.route(
    (url) => url.hostname !== 'localhost',
    (route) => route.abort(),
  );
});

for (const slug of ['forward-deployed-engineer', 'fde-vs-staff-augmentation', 'sample-deliverables', 'for-microsoft-partners']) {
  test(`/${slug} is complete without JavaScript`, async ({ page, request }) => {
    const response = await page.goto(`/${slug}`);
    expect(response?.status()).toBe(200);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('h1')).not.toBeEmpty();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${ORIGIN}/${slug}`);

    const ogImage = await page.locator('meta[property="og:image"]').getAttribute('content');
    expect(ogImage).toBe(`${ORIGIN}/images/og/${slug}.png`);
    const image = await request.get(`/images/og/${slug}.png`);
    expect(image.status()).toBe(200);
    expect(image.headers()['content-type']).toBe('image/png');
  });
}

test('a campaign URL keeps the plain contact canonical', async ({ page }) => {
  await page.goto('/contact?utm_source=x');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${ORIGIN}/contact`);
});

test('the service worker does not precache the share images', async ({ request }) => {
  const response = await request.get('/sw.js');
  expect(response.status()).toBe(200);
  const worker = await response.text();
  expect(worker).toContain('precacheAndRoute');
  expect(worker).not.toContain('images/og/');
  expect(worker).not.toContain('images/og-default.png');
});
