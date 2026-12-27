import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// The local static server has no auth and no API: sign-in, the current user and every
// outreach call are mocked, and anything off localhost is blocked.
type Calls = { logins: number; leads: number; deletes: string[] };

const entry = (id: string, name: string) => ({
  id,
  name,
  email: `${id}@example.com`,
  orgType: 'biz_51_500',
  agentStage: 'team_no_rules',
  tools: ['claude_code'],
  help: 'adoption_sprint',
  goal: 'Ship reviewed features every week.',
  start: 'this_quarter',
  budget: '',
  source: { ref: '', utmSource: '', utmCampaign: '' },
  score: 5,
  tier: 'warm',
  tags: [],
  status: 'new',
  outcome: '',
  notes: '',
  consentAt: '2026-12-01T00:00:00.000Z',
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
  submissions: 1,
  promotedLeadId: '',
});

async function mockAdmin(page: Page, leadsStatus: 200 | 401): Promise<Calls> {
  const calls: Calls = { logins: 0, leads: 0, deletes: [] };
  await page.route(
    (url) => url.hostname !== 'localhost',
    (route) => route.abort(),
  );
  // Stands in for Microsoft sign-in: it "succeeds" and returns to the admin page.
  await page.route('**/.auth/login/**', (route) => {
    calls.logins += 1;
    return route.fulfill({ contentType: 'text/html', body: '<script>location.replace("/admin")</script>' });
  });
  await page.route('**/.auth/me', (route) =>
    route.fulfill({ json: { clientPrincipal: { userDetails: 'admin@example.com', userRoles: ['authenticated', 'admin'] } } }),
  );
  await page.route('**/api/outreach/**', (route) => {
    const method = route.request().method();
    const path = new URL(route.request().url()).pathname;
    if (method === 'GET' && path === '/api/outreach/leads') {
      calls.leads += 1;
      return leadsStatus === 200 ? route.fulfill({ json: { leads: [] } }) : route.fulfill({ status: 401, json: {} });
    }
    if (method === 'GET' && path === '/api/outreach/waitlist') {
      return route.fulfill({ json: { entries: [entry('a1', 'Ada Lovelace'), entry('g2', 'Grace Hopper')] } });
    }
    if (method === 'DELETE' && path.startsWith('/api/outreach/waitlist/')) {
      calls.deletes.push(path);
      return route.fulfill({ json: { ok: true } });
    }
    return route.fulfill({ status: 404, json: {} });
  });
  return calls;
}

test('an admin deletes a waitlist entry after confirming', async ({ page }) => {
  const calls = await mockAdmin(page, 200);
  await page.goto('/admin');
  await expect(page.getByText('Signed in as admin@example.com')).toBeVisible();
  await page.getByRole('tab', { name: 'Waitlist' }).click();

  const table = page.getByRole('table', { name: 'Waitlist entries' });
  await table.getByRole('button', { name: 'Ada Lovelace' }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();

  await expect(page.getByRole('group', { name: 'Delete Ada Lovelace? This is permanent.' })).toBeVisible();
  expect(calls.deletes).toEqual([]);

  await page.getByRole('button', { name: 'Confirm delete' }).click();

  await expect(table.getByRole('button', { name: 'Ada Lovelace' })).toHaveCount(0);
  await expect(table.getByRole('button', { name: 'Grace Hopper' })).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'Showing' })).toHaveText('Showing 1 of 1 entries. Deleted Ada Lovelace.');
  expect(calls.deletes).toEqual(['/api/outreach/waitlist/a1']);
});

test('a session the API keeps rejecting shows a message instead of looping through sign-in', async ({ page }) => {
  const calls = await mockAdmin(page, 401);
  await page.goto('/admin');

  await expect(page.getByRole('alert')).toHaveText('Your session could not be confirmed. Sign in again.');
  await expect(page.getByRole('link', { name: 'Sign in again' })).toHaveAttribute(
    'href',
    '/.auth/login/aad?post_login_redirect_uri=/admin',
  );
  await expect(page).toHaveURL('/admin');
  await expect(page.getByText(/Signed in as/)).toHaveCount(0);
  expect(calls.leads).toBe(2);
  expect(calls.logins).toBe(1);
});
