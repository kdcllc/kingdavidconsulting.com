import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// Every network call is mocked or blocked: nothing reaches a live API or third party.
async function mockApi(page: Page): Promise<Record<string, unknown>[]> {
  const posts: Record<string, unknown>[] = [];
  await page.route(
    (url) => url.hostname !== 'localhost',
    (route) => route.abort(),
  );
  await page.route('**/api/challenge', (route) => route.fulfill({ json: { question: 'What is 2 + 3?', token: 't' } }));
  await page.route('**/api/contact', async (route) => {
    posts.push(route.request().postDataJSON() as Record<string, unknown>);
    await route.fulfill({ json: { ok: true } });
  });
  return posts;
}

// Client-side navigation through the footer link (visible on every viewport), then send the form.
async function sendFromContactPage(page: Page): Promise<void> {
  await page.locator('footer a[href="/contact"]').first().click();
  await expect(page).toHaveURL(/\/contact$/);
  // The home page has a form too: wait for the contact page to replace it before typing.
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/contact/i);
  await page.getByLabel('Name', { exact: true }).fill('Test Sender');
  await page.getByLabel('Email', { exact: true }).fill('sender@example.com');
  await page.getByLabel('Message', { exact: true }).fill('Please review our Azure workload.');
  await page.getByLabel('Quick check: What is 2 + 3?').fill('5');
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Message sent' })).toBeVisible();
}

test('campaign attribution from the landing page reaches the contact POST', async ({ page }) => {
  const posts = await mockApi(page);
  await page.goto('/?utm_source=nuget&utm_medium=readme&utm_campaign=cronscheduler.aspnetcore');
  await sendFromContactPage(page);
  expect(posts).toHaveLength(1);
  expect(posts[0]?.attribution).toEqual({
    source: 'nuget',
    medium: 'readme',
    campaign: 'cronscheduler.aspnetcore',
    landingPath: '/',
  });
});

test('a direct visit sends no attribution key', async ({ page }) => {
  const posts = await mockApi(page);
  await page.goto('/');
  await sendFromContactPage(page);
  expect(posts).toHaveLength(1);
  expect(posts[0]).toHaveProperty('email', 'sender@example.com');
  expect(posts[0]).not.toHaveProperty('attribution');
});
