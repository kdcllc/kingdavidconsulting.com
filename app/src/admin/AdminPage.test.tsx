import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import AdminPage from './AdminPage';
import { createOutreachClient, resetSignedOutState } from './api';
import type { WaitlistClient } from './waitlistApi';
import type { WaitlistEntry } from './waitlistContract';
import { OUTREACH_ENDPOINTS } from './outreachContract';
import type { Activity, Lead } from './outreachContract';
import { defined } from '../test/defined';

const TODAY = '2026-12-12';

const makeLead = (overrides: Partial<Lead>): Lead => ({
  id: 'x',
  organization: 'Org',
  type: 'business',
  contactName: '',
  email: '',
  website: '',
  country: '',
  status: 'new',
  notes: '',
  lastContactedAt: '',
  nextFollowUpAt: '',
  source: '',
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
  ...overrides,
});

const LEADS: Lead[] = [
  makeLead({
    id: 'l1',
    organization: 'Beth Shalom',
    type: 'ministry',
    contactName: 'Dana Levi',
    email: 'dana@bethshalom.org',
    country: 'Israel',
    status: 'new',
    nextFollowUpAt: '2026-12-10',
  }),
  makeLead({
    id: 'l2',
    organization: 'Acme Works',
    type: 'business',
    contactName: 'Ann Lee',
    email: 'ann@acme.com',
    country: 'USA',
    status: 'contacted',
    nextFollowUpAt: TODAY,
  }),
  makeLead({
    id: 'l3',
    organization: 'Hope Alliance',
    type: 'nonprofit',
    email: 'info@hope.org',
    status: 'do_not_contact',
    nextFollowUpAt: '2026-11-01',
  }),
  makeLead({ id: 'l4', organization: 'Future Partner', type: 'partner', status: 'replied', nextFollowUpAt: '2026-12-13' }),
];

const json = (status: number, body?: unknown) =>
  ({ ok: status >= 200 && status < 300, status, type: 'basic', json: async () => body }) as unknown as Response;

type Handler = (url: string, init: RequestInit | undefined) => Response | Promise<Response>;
let api: Handler;
const fetchMock = vi.fn((url: string, init?: RequestInit) => {
  if (url === '/.auth/me')
    return Promise.resolve(json(200, { clientPrincipal: { userDetails: 'owner@example.com', userRoles: ['admin'] } }));
  return Promise.resolve(api(url, init));
});

const defaultApi: Handler = (url, init) => {
  const method = init?.method ?? 'GET';
  if (url === OUTREACH_ENDPOINTS.leads && method === 'GET') return json(200, { leads: LEADS });
  if (url.endsWith('/activities') && method === 'GET') return json(200, { activities: [] });
  return json(500, { error: 'unexpected' });
};

const calls = (method: string, url?: string) =>
  fetchMock.mock.calls.filter(([u, init]) => (init?.method ?? 'GET') === method && (url === undefined || u === url));

beforeEach(() => {
  api = defaultApi;
  fetchMock.mockClear();
  window.sessionStorage.clear();
  resetSignedOutState();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const renderPage = async () => {
  const view = render(<AdminPage today={TODAY} />);
  await screen.findByRole('table');
  return view;
};

const tableRows = () => within(screen.getByRole('table')).getAllByRole('row').slice(1);
const rowFor = (org: string) => screen.getByRole('button', { name: org }).closest('tr') as HTMLTableRowElement;
const stat = (key: string) => document.querySelector(`[data-stat="${key}"] .admin-stat__value`)?.textContent;

describe('AdminPage', () => {
  it('renders the leads from the API with the signed-in user, counts and due marks', async () => {
    await renderPage();
    expect(screen.getByRole('heading', { level: 1, name: 'Outreach' })).toBeInTheDocument();
    expect(await screen.findByText('Signed in as owner@example.com')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Sign out' })).toHaveAttribute('href', '/.auth/logout?post_logout_redirect_uri=/');
    expect(tableRows()).toHaveLength(4);

    const headers = within(screen.getByRole('table'))
      .getAllByRole('columnheader')
      .map((h) => h.textContent);
    expect(headers).toEqual(['Organization', 'Type', 'Contact', 'Country', 'Status', 'Last contacted', 'Next follow-up']);

    // Due: Beth Shalom (past, open) and Acme (today). Hope (closed) and Future (tomorrow) are not.
    expect(screen.getByText('Follow-ups due')).toBeInTheDocument();
    expect(stat('due')).toBe('2');
    expect(stat('total')).toBe('4');
    expect(stat('new')).toBe('1');
    expect(stat('contacted')).toBe('1');
    expect(stat('do_not_contact')).toBe('1');
    expect(stat('won')).toBe('0');
    expect(rowFor('Beth Shalom')).toHaveClass('admin-row--due');
    expect(rowFor('Acme Works')).toHaveClass('admin-row--due');
    expect(within(rowFor('Acme Works')).getByText('Due')).toBeInTheDocument();
    expect(rowFor('Hope Alliance')).not.toHaveClass('admin-row--due');
    expect(rowFor('Future Partner')).not.toHaveClass('admin-row--due');

    // Every call goes to the outreach API or /.auth/me; nothing else (no email sending, no analytics).
    for (const [url] of fetchMock.mock.calls) expect(url === '/.auth/me' || url.startsWith('/api/outreach/')).toBe(true);
  });

  it('filters by status and type and searches organization, contact and email', async () => {
    await renderPage();
    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'contacted' } });
    expect(tableRows()).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Acme Works' })).toBeInTheDocument();
    expect(screen.getByText('Showing 1 of 4 leads.')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Status'), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText('Type'), { target: { value: 'ministry' } });
    expect(tableRows().map((r) => defined(within(r).getAllByRole('button')[0]).textContent)).toEqual(['Beth Shalom']);

    fireEvent.change(screen.getByLabelText('Type'), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'ANN LEE' } });
    expect(tableRows()).toHaveLength(1);
    fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'hope.org' } });
    expect(screen.getByRole('button', { name: 'Hope Alliance' })).toBeInTheDocument();
    expect(tableRows()).toHaveLength(1);
    fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'nothing-matches' } });
    expect(screen.getByText('No leads match.')).toBeInTheDocument();
  });

  it('shows a mailto Email link for a contactable lead and none for do_not_contact', async () => {
    await renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Beth Shalom' }));
    const detail = await screen.findByRole('region', { name: 'Beth Shalom' });
    const link = within(detail).getByRole('link', { name: 'Email' });
    expect(link).toHaveAttribute(
      'href',
      `mailto:dana@bethshalom.org?subject=${encodeURIComponent('King David Consulting LLC and Beth Shalom')}`,
    );
    expect(link.getAttribute('href')).toContain('subject=King%20David%20Consulting%20LLC%20and%20Beth%20Shalom');

    fireEvent.click(screen.getByRole('button', { name: 'Hope Alliance' }));
    const dnc = await screen.findByRole('region', { name: 'Hope Alliance' });
    expect(dnc).toHaveTextContent('Hope Alliance');
    expect(within(dnc).queryByRole('link', { name: 'Email' })).toBeNull();
    expect(document.querySelector('a[href^="mailto:"]')).toBeNull();
    expect(within(dnc).getByText(/marked do not contact/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Future Partner' }));
    const noEmail = await screen.findByRole('region', { name: 'Future Partner' });
    expect(within(noEmail).queryByRole('link', { name: 'Email' })).toBeNull();
  });

  it('shows the not-authorized message on 403', async () => {
    api = () => json(403, { error: 'forbidden' });
    render(<AdminPage today={TODAY} />);
    expect(await screen.findByText(/not allowed to use the outreach admin/)).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.getByRole('link', { name: 'Sign out' })).toBeInTheDocument();
  });

  it('moves to Microsoft sign-in when the API answers 401', async () => {
    api = () => json(401);
    const navigate = vi.fn();
    render(<AdminPage today={TODAY} client={createOutreachClient({ navigate })} />);
    expect(await screen.findByText(/Your session has ended/)).toBeInTheDocument();
    expect(navigate).toHaveBeenCalledWith('/.auth/login/aad?post_login_redirect_uri=/admin');
  });

  it('shows a sign-in link instead of redirecting again right after a redirect', async () => {
    api = () => json(401);
    const navigate = vi.fn();
    const client = createOutreachClient({ navigate });
    const first = render(<AdminPage today={TODAY} client={client} />);
    expect(await screen.findByText(/Your session has ended/)).toBeInTheDocument();
    expect(await screen.findByText('Signed in as owner@example.com')).toBeInTheDocument();
    first.unmount();
    resetSignedOutState(); // the return from sign-in is a new page load

    render(<AdminPage today={TODAY} client={client} />);
    expect(await screen.findByText(/Your session could not be confirmed/)).toHaveTextContent(
      'Your session could not be confirmed. Sign in again.',
    );
    expect(screen.getByRole('link', { name: 'Sign in again' })).toHaveAttribute('href', '/.auth/login/aad?post_login_redirect_uri=/admin');
    expect(navigate).toHaveBeenCalledTimes(1);
    // Let /.auth/me resolve, so a missing name is not just a pending request.
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
    expect(screen.getByRole('link', { name: 'Sign out' })).toBeInTheDocument();
    expect(screen.queryByText(/Signed in as/)).toBeNull();
  });

  const waitlistStub = (): WaitlistClient => ({
    listEntries: vi.fn().mockResolvedValue([]),
    updateEntry: vi.fn(),
    promoteEntry: vi.fn(),
    deleteWaitlistEntry: vi.fn(),
  });

  it.each([
    ['failed', () => json(500, { error: 'storage' }), 'Could not load the leads. Please try again.'],
    ['is pending', () => new Promise<Response>(() => {}), 'Loading leads…'],
  ])('keeps the Waitlist tab usable when the leads request %s', async (_name, response, message) => {
    api = response;
    render(<AdminPage today={TODAY} waitlistClient={waitlistStub()} />);
    expect(await screen.findByText(message)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Waitlist' }));
    expect(await screen.findByText('No waitlist entries yet.')).toBeInTheDocument();
  });

  it('reloads the outreach leads after an entry is copied from the waitlist', async () => {
    const entry: WaitlistEntry = {
      id: 'w1',
      name: 'Wendy',
      email: 'wendy@new.org',
      orgType: 'ministry',
      agentStage: 'experimenting',
      tools: ['cursor'],
      help: 'workshop',
      goal: 'goal',
      start: '',
      budget: '',
      source: { ref: '', utmSource: '', utmCampaign: '' },
      score: 3,
      tier: 'cool',
      tags: [],
      status: 'new',
      outcome: '',
      notes: '',
      consentAt: '2026-12-01T00:00:00.000Z',
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
      submissions: 1,
      promotedLeadId: '',
    };
    let leads = LEADS;
    api = (url, init) => (url === OUTREACH_ENDPOINTS.leads ? json(200, { leads }) : defaultApi(url, init));
    const promoteEntry = vi.fn(async () => {
      leads = [...LEADS, makeLead({ id: 'l9', organization: 'Copied Org' })];
      return { entry: { ...entry, promotedLeadId: 'l9' }, leadId: 'l9', created: true };
    });
    render(<AdminPage today={TODAY} waitlistClient={{ ...waitlistStub(), listEntries: async () => [entry], promoteEntry }} />);
    await screen.findByRole('table');
    fireEvent.click(screen.getByRole('tab', { name: 'Waitlist' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Wendy' }));
    fireEvent.click(screen.getByRole('button', { name: 'Copy to outreach leads' }));
    await screen.findByText('Lead created');
    fireEvent.click(screen.getByRole('tab', { name: 'Outreach leads' }));
    expect(await screen.findByRole('button', { name: 'Copied Org' })).toBeInTheDocument();
  });

  it('shows an error with Try again on a server error', async () => {
    let fail = true;
    api = (url, init) => (fail ? json(500, { error: 'storage' }) : defaultApi(url, init));
    render(<AdminPage today={TODAY} />);
    expect(await screen.findByText('Could not load the leads. Please try again.')).toBeInTheDocument();
    fail = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('table')).toBeInTheDocument();
  });

  it('adds a lead, showing client and server field errors next to the fields', async () => {
    const created = makeLead({ id: 'new1', organization: 'New Ministry', type: 'ministry', email: 'hi@new.org' });
    let serverRejects = true;
    api = (url, init) => {
      if (url === OUTREACH_ENDPOINTS.leads && init?.method === 'POST') {
        if (serverRejects) return json(400, { errors: { email: 'invalid' } });
        return json(201, { lead: created });
      }
      return defaultApi(url, init);
    };
    await renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Add lead' }));
    const form = screen.getByRole('form', { name: 'Add lead' });
    for (const label of [
      'Organization (required)',
      'Type',
      'Contact name',
      'Email',
      'Website',
      'Country',
      'Status',
      'Last contacted',
      'Next follow-up',
      'Source',
      'Notes',
    ]) {
      expect(within(form).getByLabelText(label)).toBeInTheDocument();
    }
    expect(within(form).getByLabelText('Last contacted')).toHaveAttribute('type', 'date');

    fireEvent.click(within(form).getByRole('button', { name: 'Add lead' }));
    const orgInput = within(form).getByLabelText('Organization (required)');
    expect(await within(form).findByText('Organization is required.')).toBeInTheDocument();
    expect(orgInput).toHaveAttribute('aria-invalid', 'true');
    expect(calls('POST', OUTREACH_ENDPOINTS.leads)).toHaveLength(0);

    fireEvent.change(orgInput, { target: { value: 'New Ministry' } });
    fireEvent.change(within(form).getByLabelText('Type'), { target: { value: 'ministry' } });
    fireEvent.change(within(form).getByLabelText('Email'), { target: { value: 'hi@new.org' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Add lead' }));
    expect(await within(form).findByText('Enter a valid email address.')).toBeInTheDocument();
    expect(within(form).getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');

    serverRejects = false;
    fireEvent.click(within(form).getByRole('button', { name: 'Add lead' }));
    expect(await screen.findByRole('region', { name: 'New Ministry' })).toBeInTheDocument();
    const posts = calls('POST', OUTREACH_ENDPOINTS.leads);
    expect(posts).toHaveLength(2);
    expect(JSON.parse(defined(posts[1])[1]?.body as string)).toMatchObject({
      organization: 'New Ministry',
      type: 'ministry',
      email: 'hi@new.org',
      status: 'new',
    });
    expect(tableRows()).toHaveLength(5);
    expect(tableRows()[0]).toHaveTextContent('New Ministry');
  });

  it('edits a lead with PUT and updates the row', async () => {
    api = (url, init) => {
      if (url === OUTREACH_ENDPOINTS.lead('l2') && init?.method === 'PUT') {
        return json(200, { lead: { ...LEADS[1], ...JSON.parse(init.body as string), updatedAt: 'later' } });
      }
      return defaultApi(url, init);
    };
    await renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Acme Works' }));
    fireEvent.click(within(await screen.findByRole('region', { name: 'Acme Works' })).getByRole('button', { name: 'Edit' }));
    const form = screen.getByRole('form', { name: 'Edit lead' });
    expect(within(form).getByLabelText('Organization (required)')).toHaveValue('Acme Works');
    fireEvent.change(within(form).getByLabelText('Status'), { target: { value: 'won' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Save changes' }));
    await screen.findByRole('region', { name: 'Acme Works' });
    expect(within(rowFor('Acme Works')).getByText('Won')).toBeInTheDocument();
    expect(rowFor('Acme Works')).not.toHaveClass('admin-row--due');
  });

  it('deletes a lead only after window.confirm', async () => {
    api = (url, init) => (init?.method === 'DELETE' ? json(204) : defaultApi(url, init));
    await renderPage();
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    fireEvent.click(screen.getByRole('button', { name: 'Future Partner' }));
    const detail = await screen.findByRole('region', { name: 'Future Partner' });
    fireEvent.click(within(detail).getByRole('button', { name: 'Delete' }));
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(calls('DELETE')).toHaveLength(0);

    fireEvent.click(within(detail).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Future Partner' })).toBeNull());
    expect(calls('DELETE', OUTREACH_ENDPOINTS.lead('l4'))).toHaveLength(1);
    expect(tableRows()).toHaveLength(3);
  });

  it('shows the outreach log and updates the lead from the add-activity response', async () => {
    const existing: Activity = {
      id: 'a1',
      leadId: 'l1',
      kind: 'note',
      date: '2026-12-01',
      summary: 'Found on a ministry list',
      createdAt: 'c',
    };
    const added: Activity = { id: 'a2', leadId: 'l1', kind: 'email', date: TODAY, summary: 'Sent intro', createdAt: 'c2' };
    api = (url, init) => {
      if (url === OUTREACH_ENDPOINTS.activities('l1')) {
        if (init?.method === 'POST') {
          return json(201, {
            activity: added,
            lead: { ...LEADS[0], status: 'contacted', lastContactedAt: TODAY, nextFollowUpAt: '2026-12-26' },
          });
        }
        return json(200, { activities: [existing] });
      }
      return defaultApi(url, init);
    };
    await renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Beth Shalom' }));
    const detail = await screen.findByRole('region', { name: 'Beth Shalom' });
    expect(await within(detail).findByText('Found on a ministry list')).toBeInTheDocument();

    const form = within(detail).getByRole('form', { name: 'Add outreach entry' });
    expect(within(form).getByLabelText('Date')).toHaveValue(TODAY);
    expect(within(form).getByLabelText('Kind')).toHaveValue('email');
    fireEvent.change(within(form).getByLabelText('Summary'), { target: { value: 'Sent intro' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Add entry' }));

    expect(await within(detail).findByText('Sent intro')).toBeInTheDocument();
    const posted = calls('POST', OUTREACH_ENDPOINTS.activities('l1'));
    expect(JSON.parse(defined(posted[0])[1]?.body as string)).toEqual({ kind: 'email', date: TODAY, summary: 'Sent intro' });
    const items = within(detail).getAllByRole('listitem');
    expect(items[0]).toHaveTextContent(`${TODAY} Email`);
    expect(within(rowFor('Beth Shalom')).getByText('Contacted')).toBeInTheDocument();
    expect(within(rowFor('Beth Shalom')).getByText(TODAY)).toBeInTheDocument();
    expect(rowFor('Beth Shalom')).not.toHaveClass('admin-row--due');
    expect(stat('due')).toBe('1');
  });

  it('imports a CSV in batches, shows the totals with line numbers and reloads', async () => {
    const header = 'Organization,Email,Type,Status\n';
    const body = Array.from({ length: 55 }, (_, i) => `Org ${i},org${i}@example.org,${i === 0 ? 'Ministry' : ''},`).join('\n');
    const sizes: number[] = [];
    api = (url, init) => {
      if (url === OUTREACH_ENDPOINTS.import) {
        const leads = (JSON.parse(init?.body as string) as { leads: Record<string, string>[] }).leads;
        sizes.push(leads.length);
        if (sizes.length === 1) {
          expect(leads[0]).toMatchObject({ organization: 'Org 0', type: 'ministry' });
          expect(leads[1]).toMatchObject({ organization: 'Org 1', type: 'partner' });
          return json(200, { created: 48, skipped: 1, errors: [{ row: 2, errors: { email: 'invalid' } }] });
        }
        return json(200, { created: leads.length, skipped: 0, errors: [] });
      }
      return defaultApi(url, init);
    };
    await renderPage();
    const panel = screen.getByRole('region', { name: 'Import CSV' });
    fireEvent.change(within(panel).getByLabelText('Default type'), { target: { value: 'partner' } });
    const fileInput = within(panel).getByLabelText('CSV file');
    expect(fileInput).toHaveAttribute('accept', '.csv,text/csv');
    const file = new File([header + body], 'leads.csv', { type: 'text/csv' });
    await act(async () => {
      fireEvent.change(fileInput, { target: { files: [file] } });
    });
    expect(await within(panel).findByText('leads.csv: 55 rows ready to import.')).toBeInTheDocument();
    const getsBefore = calls('GET', OUTREACH_ENDPOINTS.leads).length;

    fireEvent.click(within(panel).getByRole('button', { name: 'Import 55 rows' }));
    expect(await within(panel).findByText(/Line 4:/)).toHaveTextContent('Line 4: Email: Enter a valid email address.');
    expect(sizes).toEqual([50, 5]);
    const totals = panel.querySelector('.admin-import__totals') as HTMLElement;
    expect(totals).toHaveTextContent('Created: 53');
    expect(totals).toHaveTextContent('Skipped as duplicates: 1');
    expect(totals).toHaveTextContent('Errors: 1');
    await waitFor(() => expect(calls('GET', OUTREACH_ENDPOINTS.leads).length).toBe(getsBefore + 1));
  });

  it('exports the filtered list as outreach-leads-YYYY-MM-DD.csv', async () => {
    const createObjectURL = vi.fn((blob: Blob) => {
      void blob;
      return 'blob:outreach';
    });
    const revokeObjectURL = vi.fn();
    const urlStatics = URL as unknown as Record<string, unknown>;
    const original = { create: urlStatics.createObjectURL, revoke: urlStatics.revokeObjectURL };
    urlStatics.createObjectURL = createObjectURL;
    urlStatics.revokeObjectURL = revokeObjectURL;
    onTestFinished(() => {
      urlStatics.createObjectURL = original.create;
      urlStatics.revokeObjectURL = original.revoke;
    });
    let downloaded: { name: string; href: string } | null = null;
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      downloaded = { name: this.download, href: this.href };
    });
    await renderPage();
    fireEvent.change(screen.getByLabelText('Type'), { target: { value: 'ministry' } });
    fireEvent.click(screen.getByRole('button', { name: 'Export CSV' }));
    expect(click).toHaveBeenCalledTimes(1);
    expect(downloaded).toEqual({ name: `outreach-leads-${TODAY}.csv`, href: 'blob:outreach' });
    const blob = defined(createObjectURL.mock.calls[0])[0];
    const text = await blob.text();
    expect(text).toContain('Beth Shalom');
    expect(text).not.toContain('Acme Works');
    expect(text.split('\r\n')[0]).toContain('organization,type,contact name,email');
    await waitFor(() => expect(revokeObjectURL).toHaveBeenCalledWith('blob:outreach'));
  });

  it('switches to the waitlist tab with the injected client and back again', async () => {
    const listEntries = vi.fn().mockResolvedValue([]);
    const waitlistClient: WaitlistClient = { listEntries, updateEntry: vi.fn(), promoteEntry: vi.fn(), deleteWaitlistEntry: vi.fn() };
    render(<AdminPage today={TODAY} waitlistClient={waitlistClient} />);
    await screen.findByRole('table');

    const leadsTab = screen.getByRole('tab', { name: 'Outreach leads' });
    const waitlistTab = screen.getByRole('tab', { name: 'Waitlist' });
    expect(screen.getByRole('tablist')).toContainElement(waitlistTab);
    expect(leadsTab).toHaveAttribute('aria-selected', 'true');
    expect(waitlistTab).toHaveAttribute('aria-selected', 'false');
    expect(listEntries).not.toHaveBeenCalled();

    fireEvent.click(waitlistTab);
    expect(waitlistTab).toHaveAttribute('aria-selected', 'true');
    expect(leadsTab).toHaveAttribute('aria-selected', 'false');
    const panel = screen.getByRole('tabpanel', { name: 'Waitlist' });
    expect(await within(panel).findByText('No waitlist entries yet.')).toBeInTheDocument();
    expect(listEntries).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'Add lead' })).toBeNull();

    fireEvent.keyDown(waitlistTab, { key: 'ArrowLeft' });
    expect(leadsTab).toHaveAttribute('aria-selected', 'true');
    expect(leadsTab).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Add lead' })).toBeInTheDocument();
    expect(screen.queryByText('No waitlist entries yet.')).toBeNull();
  });
});

describe('AdminPage analytics tab', () => {
  const renderOnWaitlist = async () => {
    const report = vi.fn(() => new Promise<never>(() => {}));
    const waitlistClient: WaitlistClient = {
      listEntries: vi.fn().mockResolvedValue([]),
      updateEntry: vi.fn(),
      promoteEntry: vi.fn(),
      deleteWaitlistEntry: vi.fn(),
    };
    render(<AdminPage today={TODAY} waitlistClient={waitlistClient} analyticsClient={{ report }} />);
    await screen.findByRole('table');
    const waitlistTab = screen.getByRole('tab', { name: 'Waitlist' });
    fireEvent.click(waitlistTab);
    await screen.findByText('No waitlist entries yet.');
    return { report, waitlistTab };
  };

  it('is the third tab and is reached with ArrowRight from Waitlist', async () => {
    const { report, waitlistTab } = await renderOnWaitlist();
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['Outreach leads', 'Waitlist', 'Analytics']);
    expect(report).not.toHaveBeenCalled();

    fireEvent.keyDown(waitlistTab, { key: 'ArrowRight' });
    const analyticsTab = screen.getByRole('tab', { name: 'Analytics' });
    expect(analyticsTab).toHaveAttribute('aria-selected', 'true');
    expect(analyticsTab).toHaveFocus();
    expect(within(screen.getByRole('tabpanel', { name: 'Analytics' })).getByText('Loading analytics…')).toBeInTheDocument();
    expect(report).toHaveBeenCalledTimes(1);
  });

  it('is selected with End', async () => {
    const { waitlistTab } = await renderOnWaitlist();
    fireEvent.keyDown(waitlistTab, { key: 'End' });
    expect(screen.getByRole('tab', { name: 'Analytics' })).toHaveAttribute('aria-selected', 'true');
  });

  it('uses the page-level message when the report is forbidden', async () => {
    api = (url, init) => (url.startsWith('/api/outreach/analytics/') ? json(403) : defaultApi(url, init));
    render(<AdminPage today={TODAY} />);
    await screen.findByRole('table');
    fireEvent.click(screen.getByRole('tab', { name: 'Analytics' }));
    expect(await screen.findByText(/not allowed to use the outreach admin/)).toBeInTheDocument();
    expect(screen.queryByRole('tablist')).toBeNull();
  });
});
