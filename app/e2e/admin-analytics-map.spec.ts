import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// The current user and every outreach call are mocked, and anything off localhost is blocked.
const report = {
  site: 'all',
  from: '2026-12-02',
  to: '2026-12-31',
  totals: { views: 1240, uniques: 388 },
  days: Array.from({ length: 30 }, (_, i) => ({
    date: `2026-12-${String(i + 2).padStart(2, '0')}`,
    views: 20 + i,
    uniques: 5,
    imported: i % 3,
  })),
  windows: { last7: 310, last30: 1240, allTime: 3123 },
  paths: [{ key: '/a-very-long-path-segment-that-must-not-widen-the-page-on-a-narrow-screen', views: 900 }],
  referrers: [{ key: 'www.google.com', views: 500 }],
  countries: [
    { key: 'US', views: 900 },
    { key: 'DE', views: 200 },
    { key: 'IN', views: 140 },
  ],
  cities: [
    { key: 'US|Illinois|Chicago|41.88|-87.63', views: 600 },
    { key: 'DE|Berlin|Berlin|52.52|13.40', views: 200 },
  ],
  devices: [{ key: 'desktop', views: 1240 }],
  browsers: [{ key: 'Chrome', views: 1240 }],
  os: [{ key: 'Windows', views: 1240 }],
  utmSources: [{ key: 'newsletter', views: 12 }],
  aiReferrers: [{ key: 'ChatGPT', views: 14 }],
  posts: [
    {
      slug: 'why-i-built-agent-kit',
      title: 'Why I built Agent Kit, with a long title that has to truncate on narrow screens',
      minutes: 6,
      views: 120,
      allTime: 135,
      imported: 15,
    },
  ],
  baseline: { source: 'hashnode', through: '2026-12-31', allTime: 1883 },
};

async function openAnalytics(page: Page) {
  await page.route(
    (url) => url.hostname !== 'localhost',
    (route) => route.abort(),
  );
  await page.route('**/.auth/me', (route) =>
    route.fulfill({ json: { clientPrincipal: { userDetails: 'admin@example.com', userRoles: ['authenticated', 'admin'] } } }),
  );
  await page.route('**/api/outreach/**', (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === '/api/outreach/leads') return route.fulfill({ json: { leads: [] } });
    if (pathname === '/api/outreach/analytics/report') return route.fulfill({ json: report });
    return route.fulfill({ status: 404, json: {} });
  });
  await page.goto('/admin');
  await page.getByRole('tab', { name: 'Analytics' }).click();
  return page.getByRole('tabpanel', { name: 'Analytics' });
}

for (const width of [1280, 375]) {
  test(`cards, articles, map and locations fit at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    const panel = await openAnalytics(page);

    await expect(page.locator('[data-stat="analytics-last7"]')).toHaveText('310Views, last 7 days');
    await expect(page.locator('[data-stat="analytics-last30"]')).toHaveText('1,240Views, last 30 days');
    await expect(page.locator('[data-stat="analytics-alltime"]')).toHaveText('3,123All-time views');
    await expect(page.locator('[data-stat="analytics-uniques"]')).toBeVisible();

    const articles = panel.getByRole('table', { name: 'Articles' });
    await expect(articles).toBeVisible();
    await expect(articles.getByRole('row', { name: /Why I built Agent Kit.*6 min read 120 135/ })).toBeVisible();

    const map = panel.getByRole('group', { name: /^World map/ });
    await expect(map).toBeVisible();
    await expect(map.getByRole('img', { name: 'Chicago, Illinois, United States — 600 views' })).toBeVisible();
    const box = (await map.boundingBox())!;
    expect(box.width).toBeGreaterThan(250);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);

    // A real pointer can travel from a shape onto its tooltip without dismissing it.
    const tooltip = panel.getByRole('tooltip');
    for (const name of ['Chicago, Illinois, United States — 600 views', 'India — 140 views']) {
      await map.getByRole('img', { name }).hover();
      await expect(tooltip).toHaveText(name);
      const tip = (await tooltip.boundingBox())!;
      await page.mouse.move(tip.x + tip.width / 2, tip.y + tip.height / 2, { steps: 10 });
      await expect(tooltip).toHaveText(name);
      await page.mouse.move(0, 0);
      await expect(tooltip).toHaveCount(0);
    }

    const cities = panel.getByRole('table', { name: 'Top cities' });
    await expect(cities).toBeVisible();
    await expect(cities.getByRole('row', { name: 'Chicago Illinois United States 600' })).toBeVisible();

    // innerWidth guards against a mobile layout viewport that silently grew to fit overflowing content.
    expect(await page.evaluate(() => [window.innerWidth, document.documentElement.scrollWidth])).toEqual([width, width]);
  });
}
