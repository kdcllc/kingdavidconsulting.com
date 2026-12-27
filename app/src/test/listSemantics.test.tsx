import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import App from '../App';
import Dashboard from '../admin/Dashboard';
import ImportPanel from '../admin/ImportPanel';
import LeadDetail from '../admin/LeadDetail';
import WaitlistPanel from '../admin/WaitlistPanel';
import type { OutreachClient } from '../admin/api';
import type { Lead } from '../admin/outreachContract';
import type { WaitlistClient } from '../admin/waitlistApi';
import { RoadmapFit } from '../pages/PageComponents';
import { siteRoutes } from '../site/routes';

// Safari/VoiceOver drops list semantics from `list-style: none` lists unless role="list" is set.
const src = resolve(import.meta.dirname, '..');
const files = readdirSync(src, { recursive: true, encoding: 'utf8' });

const selectors = [
  ...new Set(
    files
      .filter((f) => f.endsWith('.css'))
      .flatMap((f) => {
        const css = readFileSync(resolve(src, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
        return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
          .filter(([, , body = '']) => /list-style:\s*none/.test(body))
          .flatMap(([, list = '']) => list.split(',').map((s) => s.trim()));
      }),
  ),
];

// Styles with no markup: checked against the sources below so they cannot hide a real list.
const UNUSED = ['.project-highlights ul', '.contact-list', '.process-step-points'];
// Styled with list-style: none but rendered as a <div>.
const NOT_LISTS = ['.offers-grid'];

const seen = new Set<string>();

const check = () => {
  for (const list of document.body.querySelectorAll('ul, ol')) {
    for (const selector of selectors.filter((s) => list.matches(s))) {
      seen.add(selector);
      expect(list.getAttribute('role'), `${selector}: ${list.outerHTML.slice(0, 120)}`).toBe('list');
    }
  }
};

const lead: Lead = {
  id: 'l1',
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
};

const noop = () => {};

describe('list semantics', () => {
  it('has no markup for the unused list-style selectors', () => {
    const markup = files
      .filter((f) => f.endsWith('.tsx') && !f.includes('.test.'))
      .map((f) => readFileSync(resolve(src, f), 'utf8'))
      .join('\n');
    for (const name of ['project-highlights', 'contact-list', 'process-step-points']) expect(markup).not.toContain(name);
  });

  it('gives every list-style: none list role="list"', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('[]')));
    for (const { path } of siteRoutes) {
      const { unmount } = render(
        <MemoryRouter initialEntries={[path]}>
          <App />
        </MemoryRouter>,
      );
      check();
      unmount();
    }

    // No route renders RoadmapFit, so render it on its own.
    const fit = render(
      <MemoryRouter>
        <RoadmapFit path="/ai-agent-development-azure" />
      </MemoryRouter>,
    );
    check();
    fit.unmount();

    const client = {
      listActivities: vi.fn().mockResolvedValue([{ id: 'a1', date: '2026-12-02', kind: 'email', summary: 'Sent' }]),
      importLeads: vi.fn().mockResolvedValue({ created: 1, skipped: 0, errors: [] }),
    } as unknown as OutreachClient;
    const waitlist = { listEntries: vi.fn().mockResolvedValue([]) } as unknown as WaitlistClient;

    // admin.css scopes its rules under .admin-page.
    render(
      <div className="admin-page">
        <Dashboard leads={[lead]} today="2026-12-12" />
        <LeadDetail
          lead={lead}
          client={client}
          today="2026-12-12"
          onEdit={noop}
          onClose={noop}
          onDeleted={noop}
          onLeadUpdated={noop}
          onError={noop}
        />
        <ImportPanel client={client} onImported={noop} onError={noop} />
        <WaitlistPanel client={waitlist} today="2026-12-12" onAuthError={noop} />
      </div>,
    );
    await act(async () => {
      fireEvent.change(screen.getByLabelText('CSV file'), {
        target: { files: [new File(['organization\nAcme\n'], 'leads.csv', { type: 'text/csv' })] },
      });
    });
    fireEvent.click(await screen.findByRole('button', { name: /^Import 1 row/ }));
    await screen.findByText(/Created:/);
    await screen.findByText('Sent');
    await screen.findByText('No waitlist entries yet.');
    check();

    // Every styled list must have been rendered, or the assertion above proved nothing for it.
    expect(selectors.filter((s) => !seen.has(s) && !UNUSED.includes(s) && !NOT_LISTS.includes(s))).toEqual([]);
  });
});
