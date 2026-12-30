import { describe, expect, it, vi } from 'vitest';
import { LIMITS, type ContactInput } from '../../shared/contract.js';
import type { Activity, ActivityInput, Lead, LeadInput } from '../../shared/outreach.js';
import { recordInquiry } from './inquiry.js';
import type { OutreachStore } from './store.js';

const NOW = '2026-03-04T05:06:07.000Z';
const input: ContactInput = { name: 'Ada', email: 'ada@example.com', topic: 'copilot', message: 'Hello, I would like to talk.' };

const existing = { id: 'lead-1', email: 'Ada@Example.com', status: 'meeting' } as Lead;

function fakeStore(leads: Lead[] = []) {
  const listLeads = vi.fn(() => Promise.resolve(leads));
  const createLead = vi.fn((l: LeadInput, now: string): Promise<Lead> =>
    Promise.resolve({ ...l, id: 'new-id', createdAt: now, updatedAt: now }),
  );
  const saveLead = vi.fn(async () => {});
  const addActivity = vi.fn((leadId: string, a: ActivityInput, now: string): Promise<Activity> =>
    Promise.resolve({
      ...a,
      id: 'a1',
      leadId,
      createdAt: now,
    }),
  );
  const store = { listLeads, createLead, saveLead, addActivity } as unknown as OutreachStore;
  return { store, listLeads, createLead, saveLead, addActivity };
}

describe('recordInquiry', () => {
  it('creates a lead and its note for an unknown email', async () => {
    const s = fakeStore([{ ...existing, email: 'other@example.com' }]);
    expect(await recordInquiry(s.store, { ...input, company: 'Analytical Engines' }, NOW)).toBe('created');
    expect(s.createLead).toHaveBeenCalledWith(
      expect.objectContaining({
        organization: 'Analytical Engines',
        contactName: 'Ada',
        email: 'ada@example.com',
        source: 'contact form',
        status: 'new',
      }),
      NOW,
    );
    expect(s.addActivity).toHaveBeenCalledWith(
      'new-id',
      { kind: 'note', date: '2026-03-04', summary: 'Contact form (copilot): Hello, I would like to talk.' },
      NOW,
    );
  });

  it('uses the email domain as the organization when there is no company', async () => {
    const s = fakeStore();
    await recordInquiry(s.store, input, NOW);
    expect(s.createLead.mock.calls[0]![0].organization).toBe('example.com');
  });

  it('adds only a note to the lead matching the email in any case, leaving its status', async () => {
    const s = fakeStore([existing]);
    expect(await recordInquiry(s.store, { ...input, email: '  ADA@example.COM ' }, NOW)).toBe('matched');
    expect(s.createLead).not.toHaveBeenCalled();
    expect(s.saveLead).not.toHaveBeenCalled();
    expect(s.addActivity).toHaveBeenCalledTimes(1);
    expect(s.addActivity.mock.calls[0]![0]).toBe('lead-1');
  });

  it('skips a privacy request without touching the store', async () => {
    const s = fakeStore([existing]);
    expect(await recordInquiry(s.store, { ...input, topic: 'privacy' }, NOW)).toBe('skipped');
    for (const f of [s.listLeads, s.createLead, s.saveLead, s.addActivity]) expect(f).not.toHaveBeenCalled();
  });

  it('cuts the whole summary of the longest message to 2000 characters', async () => {
    const s = fakeStore();
    await recordInquiry(s.store, { ...input, message: 'x'.repeat(LIMITS.messageMax) }, NOW);
    const { summary } = s.addActivity.mock.calls[0]![1];
    expect(summary).toHaveLength(2000);
    expect(summary.startsWith('Contact form (copilot): x')).toBe(true);
  });

  const PREFIX = 'Contact form (copilot): ';
  const summaryOf = async (message: string): Promise<string> => {
    const s = fakeStore();
    await recordInquiry(s.store, { ...input, message }, NOW);
    return s.addActivity.mock.calls[0]![1].summary;
  };

  it('drops an emoji that straddles the summary limit whole', async () => {
    const head = 'x'.repeat(2000 - PREFIX.length - 1);
    const summary = await summaryOf(`${head}\u{1F600}tail`);
    expect(summary).toHaveLength(1999);
    expect(summary).toBe(PREFIX + head);
  });

  it('keeps an emoji that ends exactly at the summary limit', async () => {
    const head = 'x'.repeat(2000 - PREFIX.length - 2);
    const summary = await summaryOf(`${head}\u{1F600}tail`);
    expect(summary).toHaveLength(2000);
    expect(summary).toBe(`${PREFIX}${head}\u{1F600}`);
  });

  it('cuts plain text over the limit to exactly the limit', async () => {
    const summary = await summaryOf('x'.repeat(2001));
    expect(summary).toBe(PREFIX + 'x'.repeat(2000 - PREFIX.length));
  });

  const attribution = { source: 'nuget', medium: 'readme', campaign: 'cron' };
  const VIA = ' [via nuget / readme / cron]';

  it('records attribution on a new lead and its note', async () => {
    const s = fakeStore();
    await recordInquiry(s.store, { ...input, attribution }, NOW);
    expect(s.createLead.mock.calls[0]![0].source).toBe('contact form \u00b7 nuget / readme / cron');
    expect(s.addActivity.mock.calls[0]![1].summary).toBe(`${PREFIX}${input.message}${VIA}`);
  });

  it('adds attribution to the note of an existing lead without changing the lead', async () => {
    const s = fakeStore([existing]);
    await recordInquiry(s.store, { ...input, attribution }, NOW);
    expect(s.saveLead).not.toHaveBeenCalled();
    expect(s.createLead).not.toHaveBeenCalled();
    expect(s.addActivity.mock.calls[0]![1].summary.endsWith(VIA)).toBe(true);
  });

  it('keeps the plain source and note when attribution has no utm values', async () => {
    const s = fakeStore();
    await recordInquiry(s.store, { ...input, attribution: { landingPath: '/contact' } }, NOW);
    expect(s.createLead.mock.calls[0]![0].source).toBe('contact form');
    expect(s.addActivity.mock.calls[0]![1].summary).toBe(PREFIX + input.message);
  });

  it('cuts a long lead source to 120 characters', async () => {
    const s = fakeStore();
    await recordInquiry(s.store, { ...input, attribution: { source: 's'.repeat(100), medium: 'm'.repeat(100) } }, NOW);
    const { source } = s.createLead.mock.calls[0]![0];
    expect(source).toHaveLength(120);
    expect(source.startsWith('contact form \u00b7 sss')).toBe(true);
  });

  it('cuts the message, not the attribution, to keep the note within 2000 characters', async () => {
    const s = fakeStore();
    await recordInquiry(s.store, { ...input, message: 'x'.repeat(LIMITS.messageMax), attribution }, NOW);
    const { summary } = s.addActivity.mock.calls[0]![1];
    expect(summary).toHaveLength(2000);
    expect(summary.endsWith(`x${VIA}`)).toBe(true);
  });

  it('writes nothing when the lead fails validation', async () => {
    const s = fakeStore();
    await expect(recordInquiry(s.store, { ...input, email: 'not-an-email' }, NOW)).rejects.toThrow('invalid lead');
    expect(s.createLead).not.toHaveBeenCalled();
    expect(s.addActivity).not.toHaveBeenCalled();
  });
});
