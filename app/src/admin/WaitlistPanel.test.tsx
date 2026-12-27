import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { NotAuthorizedError, SignedOutError } from './api';
import WaitlistPanel from './WaitlistPanel';
import type { WaitlistClient } from './waitlistApi';
import type { WaitlistEntry } from './waitlistContract';
import { defined } from '../test/defined';

const make = (overrides: Partial<WaitlistEntry>): WaitlistEntry => ({
  id: 'x',
  name: 'Name',
  email: 'x@example.com',
  orgType: 'biz_1_50',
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
  ...overrides,
});

const ENTRIES = [
  make({ id: 'a', name: 'Ann Old', email: 'ann@acme.com', tier: 'hot', createdAt: '2026-12-01T00:00:00.000Z' }),
  make({
    id: 'b',
    name: 'Ben New',
    email: 'ben@shul.org',
    orgType: 'ministry',
    tags: ['ministry'],
    tier: 'warm',
    status: 'contacted',
    createdAt: '2026-12-09T00:00:00.000Z',
  }),
  make({ id: 'c', name: 'Cat Mid', goal: 'Automate reviews', createdAt: '2026-12-05T00:00:00.000Z' }),
  make({ id: 'd', name: 'Dee Done', tier: 'hot', promotedLeadId: 'lead-9', createdAt: '2026-11-01T00:00:00.000Z' }),
];

const setup = async (overrides: Partial<WaitlistClient> = {}) => {
  const client: WaitlistClient = {
    listEntries: vi.fn().mockResolvedValue(ENTRIES),
    updateEntry: vi.fn(),
    promoteEntry: vi.fn(),
    deleteWaitlistEntry: vi.fn(),
    ...overrides,
  };
  const onAuthError = vi.fn();
  render(<WaitlistPanel client={client} today="2026-12-12" onAuthError={onAuthError} />);
  await screen.findByRole('table');
  return { client, onAuthError };
};

const names = () =>
  within(screen.getByRole('table'))
    .getAllByRole('button')
    .map((b) => b.textContent);

const open = (name: string) => {
  fireEvent.click(screen.getByRole('button', { name }));
  return screen.getByRole('region', { name });
};

const stat = (key: string) => document.querySelector(`[data-stat="waitlist-${key}"] .admin-stat__value`)?.textContent;

describe('WaitlistPanel', () => {
  it('lists newest first with tier badges and tier and ministry counts', async () => {
    await setup();
    expect(names()).toEqual(['Ben New', 'Cat Mid', 'Ann Old', 'Dee Done']);
    expect([stat('hot'), stat('warm'), stat('cool'), stat('ministry')]).toEqual(['2', '1', '1', '1']);
    const row = defined(screen.getByRole('button', { name: 'Ben New' }).closest('tr'));
    expect(within(row).getByText('warm')).toHaveClass('admin-tier--warm');
    expect(row).toHaveTextContent('2026-12-09');
    expect(row).toHaveTextContent('Ministry or nonprofit');
    expect(row).toHaveTextContent('Workshop or training');
  });

  it('filters by tier, status, ministry and search text', async () => {
    await setup();
    const change = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

    change('Tier', 'hot');
    expect(names()).toEqual(['Ann Old', 'Dee Done']);
    change('Tier', '');
    change('Status', 'contacted');
    expect(names()).toEqual(['Ben New']);
    change('Status', '');
    fireEvent.click(screen.getByLabelText('Ministry only'));
    expect(names()).toEqual(['Ben New']);
    fireEvent.click(screen.getByLabelText('Ministry only'));
    change('Search', 'CAT MID');
    expect(names()).toEqual(['Cat Mid']);
    change('Search', 'acme.com');
    expect(names()).toEqual(['Ann Old']);
    change('Search', 'automate');
    expect(names()).toEqual(['Cat Mid']);
    change('Search', 'zzz');
    expect(screen.getByText('No entries match.')).toBeInTheDocument();
  });

  it('shows answers by label and saves status, outcome and notes', async () => {
    const updateEntry = vi
      .fn()
      .mockResolvedValue(make({ id: 'c', name: 'Cat Mid', status: 'call_booked', outcome: 'retainer', notes: 'Call Friday' }));
    await setup({ updateEntry });
    const detail = open('Cat Mid');
    expect(detail).toHaveTextContent('Individuals experimenting');
    expect(detail).toHaveTextContent('Cursor');
    expect(within(detail).getByLabelText('Notes')).toHaveAttribute('maxLength', '2000');

    const form = within(detail).getByRole('form', { name: 'Edit entry' });
    fireEvent.change(within(form).getByLabelText('Status'), { target: { value: 'call_booked' } });
    fireEvent.change(within(form).getByLabelText('Outcome'), { target: { value: 'retainer' } });
    fireEvent.change(within(form).getByLabelText('Notes'), { target: { value: 'Call Friday' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Save' }));

    expect(await within(detail).findByText('Saved.')).toBeInTheDocument();
    expect(updateEntry).toHaveBeenCalledWith('c', { status: 'call_booked', outcome: 'retainer', notes: 'Call Friday' });
    expect(defined(screen.getByRole('button', { name: 'Cat Mid' }).closest('tr'))).toHaveTextContent('Call booked');
  });

  it.each([
    [true, 'Lead created'],
    [false, 'Already in outreach leads'],
  ])('copies to outreach leads (created: %s)', async (created, message) => {
    const promoteEntry = vi
      .fn()
      .mockResolvedValue({ entry: make({ id: 'a', name: 'Ann Old', promotedLeadId: 'l1' }), leadId: 'l1', created });
    await setup({ promoteEntry });
    const detail = open('Ann Old');
    const copy = within(detail).getByRole('button', { name: 'Copy to outreach leads' });
    copy.focus();
    fireEvent.click(copy);
    const status = await within(detail).findByText(message);
    expect(status).toHaveAttribute('role', 'status');
    expect(status).toHaveAttribute('tabindex', '-1');
    expect(status).toHaveFocus();
    // Directly after the Save and Copy actions, ahead of Delete.
    expect(status.previousElementSibling).toContainElement(copy);
    expect(promoteEntry).toHaveBeenCalledWith('a');
    expect(within(detail).getByRole('button', { name: 'In outreach leads' })).toBeDisabled();
  });

  it('deletes only after the in-page confirm, then removes the entry and announces it', async () => {
    const deleteWaitlistEntry = vi.fn().mockResolvedValue({ ok: true });
    const confirm = vi.spyOn(window, 'confirm');
    onTestFinished(() => confirm.mockRestore());
    await setup({ deleteWaitlistEntry });
    const detail = open('Ann Old');
    fireEvent.click(within(detail).getByRole('button', { name: 'Delete' }));
    expect(deleteWaitlistEntry).not.toHaveBeenCalled();
    expect(detail).toHaveTextContent('This is permanent.');
    expect(detail).not.toHaveTextContent('outreach lead copied');
    expect(within(detail).getByRole('button', { name: 'Cancel' })).toHaveFocus();

    fireEvent.click(within(detail).getByRole('button', { name: 'Confirm delete' }));
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Ann Old' })).toBeNull());
    expect(deleteWaitlistEntry).toHaveBeenCalledWith('a');
    expect(names()).toEqual(['Ben New', 'Cat Mid', 'Dee Done']);
    expect(screen.getByRole('status')).toHaveTextContent('Deleted Ann Old.');
    expect(confirm).not.toHaveBeenCalled();
  });

  it('says the outreach lead is kept, and cancelling deletes nothing', async () => {
    const { client } = await setup();
    const detail = open('Dee Done');
    fireEvent.click(within(detail).getByRole('button', { name: 'Delete' }));
    expect(detail).toHaveTextContent('The outreach lead copied from this entry is kept.');
    fireEvent.click(within(detail).getByRole('button', { name: 'Cancel' }));
    expect(within(detail).queryByRole('button', { name: 'Confirm delete' })).toBeNull();
    expect(within(detail).getByRole('button', { name: 'Delete' })).toHaveFocus();
    expect(client.deleteWaitlistEntry).not.toHaveBeenCalled();
    expect(names()).toContain('Dee Done');
  });

  it('keeps the entry and shows an error when the delete fails', async () => {
    await setup({ deleteWaitlistEntry: vi.fn().mockRejectedValue(new Error('boom')) });
    const detail = open('Ann Old');
    fireEvent.click(within(detail).getByRole('button', { name: 'Delete' }));
    fireEvent.click(within(detail).getByRole('button', { name: 'Confirm delete' }));
    expect(await within(detail).findByText('Could not delete the entry. Please try again.')).toBeInTheDocument();
    expect(names()).toContain('Ann Old');
  });

  it('disables copying for a promoted entry', async () => {
    await setup();
    const detail = open('Dee Done');
    expect(within(detail).getByRole('button', { name: 'In outreach leads' })).toBeDisabled();
    expect(within(detail).queryByRole('button', { name: 'Copy to outreach leads' })).toBeNull();
  });

  it('exports the filtered list with a BOM as waitlist-YYYY-MM-DD.csv', async () => {
    const createObjectURL = vi.fn((blob: Blob) => {
      void blob;
      return 'blob:waitlist';
    });
    const revokeObjectURL = vi.fn();
    const urlStatics = URL as unknown as Record<string, unknown>;
    const original = { create: urlStatics.createObjectURL, revoke: urlStatics.revokeObjectURL };
    urlStatics.createObjectURL = createObjectURL;
    urlStatics.revokeObjectURL = revokeObjectURL;
    let name = '';
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      name = this.download;
    });
    onTestFinished(() => {
      click.mockRestore();
      urlStatics.createObjectURL = original.create;
      urlStatics.revokeObjectURL = original.revoke;
    });
    await setup();
    fireEvent.change(screen.getByLabelText('Tier'), { target: { value: 'hot' } });
    fireEvent.click(screen.getByRole('button', { name: 'Export CSV' }));
    expect(name).toBe('waitlist-2026-12-12.csv');
    const blob = defined(createObjectURL.mock.calls[0])[0];
    expect([...new Uint8Array(await blob.arrayBuffer())].slice(0, 3)).toEqual([0xef, 0xbb, 0xbf]);
    const text = await blob.text();
    expect(text).toContain('Ann Old');
    expect(text).toContain('Dee Done');
    expect(text).not.toContain('Ben New');
    await waitFor(() => expect(revokeObjectURL).toHaveBeenCalledWith('blob:waitlist'));
  });

  it('shows loading, then the empty state', async () => {
    render(<WaitlistPanel client={{ ...stub(), listEntries: async () => [] }} today="2026-12-12" onAuthError={vi.fn()} />);
    expect(screen.getByText('Loading waitlist…')).toBeInTheDocument();
    expect(await screen.findByText('No waitlist entries yet.')).toBeInTheDocument();
  });

  it('shows an error with Try again', async () => {
    const listEntries = vi.fn().mockRejectedValueOnce(new Error('boom')).mockResolvedValue(ENTRIES);
    const onAuthError = vi.fn();
    render(<WaitlistPanel client={{ ...stub(), listEntries }} today="2026-12-12" onAuthError={onAuthError} />);
    expect(await screen.findByText('Could not load the waitlist. Please try again.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(onAuthError).not.toHaveBeenCalled();
  });

  it.each([new SignedOutError(), new NotAuthorizedError()])('passes "%s" from loading up', async (error) => {
    const onAuthError = vi.fn();
    render(<WaitlistPanel client={{ ...stub(), listEntries: () => Promise.reject(error) }} today="2026-12-12" onAuthError={onAuthError} />);
    await waitFor(() => expect(onAuthError).toHaveBeenCalledWith(error));
  });

  it('passes auth errors from saving and copying up', async () => {
    const error = new SignedOutError();
    const { onAuthError } = await setup({
      updateEntry: vi.fn().mockRejectedValue(error),
      promoteEntry: vi.fn().mockRejectedValue(error),
    });
    const detail = open('Ann Old');
    fireEvent.click(within(detail).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(onAuthError).toHaveBeenCalledTimes(1));
    fireEvent.click(within(detail).getByRole('button', { name: 'Copy to outreach leads' }));
    await waitFor(() => expect(onAuthError).toHaveBeenCalledTimes(2));
  });
});

function stub(): WaitlistClient {
  return { listEntries: vi.fn(), updateEntry: vi.fn(), promoteEntry: vi.fn(), deleteWaitlistEntry: vi.fn() };
}
