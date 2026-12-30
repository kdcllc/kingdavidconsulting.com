/// <reference lib="dom" />
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// Production React reports hydration mismatches as minified errors #418, #423 or #425.
const HYDRATION = /hydrat|Minified React error #(418|423|425)\b/i;

async function watch(page: Page): Promise<string[]> {
  const problems: string[] = [];
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type()) && HYDRATION.test(message.text())) problems.push(message.text());
  });
  page.on('pageerror', (error) => problems.push(error.message));
  await page.route(
    (url) => url.hostname !== 'localhost',
    (route) => route.abort(),
  );
  // Keep the first <h1> the parser creates, to show hydration adopts it rather than rendering a new one.
  await page.addInitScript(() => {
    const observer = new MutationObserver(() => {
      const heading = document.querySelector('h1');
      if (!heading) return;
      (window as unknown as { serverH1: Element }).serverH1 = heading;
      observer.disconnect();
    });
    observer.observe(document, { childList: true, subtree: true });
  });
  return problems;
}

const hydratedServerHeading = () => {
  const heading = (window as unknown as { serverH1?: Element }).serverH1;
  return !!heading?.isConnected && Object.keys(heading).some((key) => key.startsWith('__reactFiber'));
};

const fallback = (page: Page) => page.locator('#main-content > div[style*="100vh"]');

for (const path of ['/', '/services', '/forward-deployed-engineer']) {
  test(`${path} hydrates its prerendered page cleanly`, async ({ page }) => {
    const problems = await watch(page);
    await page.goto(path);
    await expect.poll(() => page.evaluate(hydratedServerHeading)).toBe(true);
    await expect(fallback(page)).toHaveCount(0);
    expect(problems).toEqual([]);
  });
}

test('client navigation from home loads the pricing page', async ({ page }) => {
  const problems = await watch(page);
  await page.goto('/');
  await expect.poll(() => page.evaluate(hydratedServerHeading)).toBe(true);
  await page.evaluate(() => ((window as unknown as { sameDocument: boolean }).sameDocument = true));
  await page.locator('footer a[href="/pricing"]').first().click();
  await expect(page).toHaveURL(/\/pricing$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/pric/i);
  await expect(fallback(page)).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { sameDocument?: boolean }).sameDocument)).toBe(true);
  expect(problems).toEqual([]);
});
