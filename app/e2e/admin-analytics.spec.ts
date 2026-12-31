import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// The local static server has no auth and no API: the current user and every outreach call are
// mocked, and anything off localhost is blocked.
const report = (site: string) => {
  const views = site === 'blog' ? 3 : 12;
  return {
    site,
    from: '2026-12-01',
    to: '2026-12-02',
    totals: { views, uniques: site === 'blog' ? 2 : 9 },
    days: [
      { date: '2026-12-01', views: views - 1, uniques: 1 },
      { date: '2026-12-02', views: 1, uniques: 1 },
    ],
    paths: [{ key: '/', views }],
    referrers: [{ key: '', views }],
    countries: [{ key: 'US', views }],
    devices: [{ key: 'desktop', views }],
    browsers: [{ key: 'Chrome', views }],
    os: [{ key: 'Windows', views }],
    utmSources: [{ key: '', views }],
  };
};

/** Returns the query of every report request. */
async function mockAdmin(page: Page): Promise<URLSearchParams[]> {
  const queries: URLSearchParams[] = [];
  await page.route(
    (url) => url.hostname !== 'localhost',
    (route) => route.abort(),
  );
  await page.route('**/.auth/me', (route) =>
    route.fulfill({ json: { clientPrincipal: { userDetails: 'admin@example.com', userRoles: ['authenticated', 'admin'] } } }),
  );
  await page.route('**/api/outreach/**', (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === '/api/outreach/leads') return route.fulfill({ json: { leads: [] } });
    if (url.pathname === '/api/outreach/analytics/report') {
      queries.push(url.searchParams);
      return route.fulfill({ json: report(url.searchParams.get('site') ?? 'all') });
    }
    return route.fulfill({ status: 404, json: {} });
  });
  return queries;
}

/** Opens /admin and reaches the Analytics tab by keyboard only. */
async function openAnalytics(page: Page) {
  await page.goto('/admin');
  await expect(page.getByText('Signed in as admin@example.com')).toBeVisible();
  await page.getByRole('tab', { name: 'Outreach leads' }).focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Analytics' })).toBeFocused();
  return page.getByRole('tabpanel', { name: 'Analytics' });
}

const views = (page: Page) => page.locator('[data-stat="analytics-views"]');

test('an admin reads the analytics and filters them to the blog', async ({ page }) => {
  const queries = await mockAdmin(page);
  const panel = await openAnalytics(page);

  await expect(views(page)).toHaveText('12Views');
  await expect(page.locator('[data-stat="analytics-uniques"]')).toHaveText('9Daily uniques (summed)');
  await expect(panel.locator('svg rect title').first()).toHaveText('2026-12-01: 11 views');
  await expect(panel.getByRole('table', { name: 'Referrers' }).getByRole('row', { name: 'Direct / none 12' })).toBeVisible();
  expect(queries.at(-1)?.get('site')).toBe('all');

  await panel.getByLabel('Site').selectOption({ label: 'Blog' });

  await expect(views(page)).toHaveText('3Views');
  expect(queries.at(-1)?.get('site')).toBe('blog');
});

test('the analytics view is structured for assistive technology', async ({ page }) => {
  await mockAdmin(page);
  const panel = await openAnalytics(page);
  await expect(views(page)).toBeVisible();

  const tabs = page.getByRole('tablist', { name: 'Admin views' }).getByRole('tab');
  await expect(tabs).toHaveCount(3);
  await expect(page.getByRole('tab', { name: 'Analytics' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tab', { selected: true })).toHaveCount(1);

  await expect(panel.getByRole('img')).toHaveAttribute('aria-label', 'Page views per day from 2026-12-01 to 2026-12-02: 12 views in total');

  const tables = panel.getByRole('table');
  await expect(tables).toHaveCount(7);
  await expect(tables.locator('caption')).toHaveText([
    'Top pages',
    'Referrers',
    'Countries',
    'Devices',
    'Browsers',
    'Operating systems',
    'UTM sources',
  ]);
});
