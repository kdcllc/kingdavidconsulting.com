import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// Every network call is mocked or blocked: nothing reaches a live API or third party.
type Reply = { status: number; body: unknown };

async function mockApi(page: Page, reply: Reply): Promise<Record<string, unknown>[]> {
  const posts: Record<string, unknown>[] = [];
  await page.route(
    (url) => url.hostname !== 'localhost',
    (route) => route.abort(),
  );
  await page.route('**/api/challenge', (route) => route.fulfill({ json: { question: 'What is 2 + 3?', token: 't' } }));
  await page.route('**/api/waitlist', async (route) => {
    posts.push(route.request().postDataJSON() as Record<string, unknown>);
    await route.fulfill({ status: reply.status, json: reply.body });
  });
  return posts;
}

async function fillForm(page: Page): Promise<void> {
  const choose = (group: string, option: string) => page.getByRole('group', { name: group }).getByLabel(option, { exact: true }).check();
  await page.getByLabel('Name', { exact: true }).fill('Ada Lovelace');
  await page.getByLabel('Work email').fill('ada@example.com');
  await choose('What kind of organization are you?', 'Business (51–500)');
  await choose('Where are you with AI coding agents today?', 'Team uses them without shared rules');
  await choose('Which tools does your team use?', 'Claude Code');
  await choose('Which tools does your team use?', 'Cursor');
  await choose('What would help most?', 'Adoption Sprint');
  await page.getByLabel('What do you want agents to deliver in the next 90 days?').fill('Ship reviewed features every week.');
  await choose('When would you like to start?', 'This quarter');
  await page.getByLabel('Quick check: What is 2 + 3?').fill('5');
}

const consentBox = (page: Page) => page.getByRole('checkbox', { name: /I agree to be contacted/ });
const submit = (page: Page) => page.getByRole('button', { name: 'Join the waitlist' });

test('a visitor joins the waitlist with consent and campaign attribution', async ({ page }, testInfo) => {
  const posts = await mockApi(page, { status: 200, body: { ok: true } });
  await page.goto('/agent-kit?ref=readme&utm_source=gh&utm_campaign=launch');

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Adopt agent-kit to ship features with AI agents your team trusts.');
  await expect(page.getByRole('region', { name: 'Proof' }).getByRole('listitem')).toHaveText([
    '21M+ NuGet downloads',
    'fin-app: 45 signed releases in 3 weeks',
    'Works with Claude Code, Cursor, Copilot and Codex',
  ]);
  await expect(page.getByRole('article').getByRole('heading')).toHaveText(['Adoption Sprint', 'Team support', 'Workshops']);
  // The challenge question only renders once the app has hydrated and fetched it.
  await expect(page.getByLabel('Quick check: What is 2 + 3?')).toBeVisible();

  if (testInfo.project.name === 'desktop') {
    const box = await page.getByRole('form', { name: 'Join the Agent Kit waitlist' }).boundingBox();
    expect(box).not.toBeNull();
    expect(box?.y).toBeLessThan(page.viewportSize()?.height ?? 0);
  }

  await fillForm(page);
  await submit(page).click();
  await expect(page.getByText('Please tick the box so we can contact you.')).toBeVisible();
  expect(posts).toHaveLength(0);

  await consentBox(page).check();
  await submit(page).click();

  const thanks = page.getByRole('status').filter({ hasText: 'on the list' });
  await expect(thanks).toContainText('Watch for a confirmation email from King David Consulting.');
  await expect(thanks.getByRole('link', { name: /install kdcllc\/skills for free/ })).toHaveAttribute(
    'href',
    'https://github.com/kdcllc/skills',
  );
  expect(posts).toHaveLength(1);
  expect(posts[0]).toMatchObject({
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    orgType: 'biz_51_500',
    agentStage: 'team_no_rules',
    tools: ['claude_code', 'cursor'],
    help: 'adoption_sprint',
    goal: 'Ship reviewed features every week.',
    start: 'this_quarter',
    consent: true,
    ref: 'readme',
    utmSource: 'gh',
    utmCampaign: 'launch',
    kdc_hp: '',
    challengeToken: 't',
    challengeAnswer: '5',
  });
});

test('a server-side email error is shown on the email field', async ({ page }) => {
  const posts = await mockApi(page, { status: 400, body: { ok: false, error: 'invalid', fields: { email: 'invalid' } } });
  await page.goto('/agent-kit');
  await fillForm(page);
  await consentBox(page).check();
  await submit(page).click();

  await expect(page.getByLabel('Work email')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByLabel('Work email')).toHaveAccessibleDescription('Please enter a valid email address.');
  expect(posts).toHaveLength(1);
});

test('the privacy notice link opens the contact form with the privacy topic selected', async ({ page }) => {
  await mockApi(page, { status: 200, body: { ok: true } });
  await page.goto('/privacy');
  await page.getByRole('link', { name: 'Use the contact form' }).click();

  await expect(page).toHaveURL('/contact?topic=privacy');
  await expect(page.getByLabel('Topic').locator('option:checked')).toHaveText('Privacy request');
});
