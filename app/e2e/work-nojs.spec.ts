import { expect, test } from '@playwright/test';

// The prerendered HTML alone, as a crawler or a visitor without JavaScript gets it.
test.use({ javaScriptEnabled: false });

test('/work lists client names without JavaScript', async ({ page }) => {
  await page.route(
    (url) => url.hostname !== 'localhost',
    (route) => route.abort(),
  );
  await page.goto('/work');
  const names = ['AmerisourceBergen', 'Coca-Cola', 'Emporos', 'Fox Entertainment', 'Microsoft'];
  for (const name of names) {
    await expect(page.getByRole('listitem').getByRole('img', { name: `${name} logo`, exact: true })).toHaveCount(1);
  }
});
