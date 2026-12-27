import { describe, expect, it, vi } from 'vitest';
import { LEAD_LIMITS, type Lead, type LeadInput } from '../../shared/outreach.js';
import type { WaitlistEntry } from '../../shared/waitlist.js';
import type { Req } from '../http.js';
import type { OutreachStore } from '../outreach/store.js';
import { handleWaitlistEntry, handleWaitlistList, handleWaitlistPromote, handleWaitlistUpdate, type WaitlistAdminDeps } from './admin.js';
import type { WaitlistStore } from './store.js';

const NOW = Date.parse('2026-12-20T12:00:00.000Z');
const NOW_ISO = '2026-12-20T12:00:00.000Z';
const ID = 'a'.repeat(64);

const principal = (roles: string[]): string =>
  Buffer.from(JSON.stringify({ identityProvider: 'aad', userDetails: 'owner', userRoles: roles })).toString('base64');

const req = (method: string, body?: unknown, over: Partial<Req> = {}): Req => ({
  method,
  headers: { 'content-type': 'application/json', 'x-ms-client-principal': principal(['admin']) },
  ...(body === undefined ? {} : { text: JSON.stringify(body) }),
  ...over,
});

const makeEntry = (over: Partial<WaitlistEntry> = {}): WaitlistEntry => ({
  id: ID,
  name: 'Ada Lovelace',
  email: 'ada@acme.example',
  orgType: 'biz_51_500',
  agentStage: 'team_no_rules',
  tools: ['claude_code', 'azure'],
  help: 'adoption_sprint',
  goal: 'Ship faster',
  start: 'this_month',
  budget: '',
  source: { ref: 'readme', utmSource: '', utmCampaign: '' },
  score: 9,
  tier: 'hot',
  tags: [],
  status: 'new',
  outcome: '',
  notes: '',
  consentAt: '2026-12-01T00:00:00.000Z',
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
  submissions: 1,
  promotedLeadId: '',
  ...over,
});

const makeLead = (over: Partial<Lead> = {}): Lead => ({
  id: 'lead-1',
  organization: 'Acme',
  type: 'business',
  contactName: 'Ada',
  email: 'ada@acme.example',
  website: '',
  country: '',
  status: 'new',
  notes: '',
  lastContactedAt: '',
  nextFollowUpAt: '',
  source: '',
  createdAt: NOW_ISO,
  updatedAt: NOW_ISO,
  ...over,
});

function setup(entries: WaitlistEntry[] = [makeEntry()], leads: Lead[] = []) {
  const rows = new Map(entries.map((e) => [e.id, e]));
  const waitlist = {
    upsertSignup: vi.fn<WaitlistStore['upsertSignup']>(),
    list: vi.fn(() => Promise.resolve([...rows.values()])),
    get: vi.fn((id: string) => Promise.resolve(rows.get(id) ?? null)),
    save: vi.fn((e: WaitlistEntry) => Promise.resolve(void rows.set(e.id, e))),
    deleteEntry: vi.fn((id: string) => Promise.resolve(rows.delete(id))),
  } satisfies WaitlistStore;
  const outreach = {
    listLeads: vi.fn(() => Promise.resolve([...leads])),
    getLead: vi.fn((id: string) => Promise.resolve(leads.find((l) => l.id === id) ?? null)),
    createLead: vi.fn((input: LeadInput, now: string) => Promise.resolve({ ...input, id: 'new-lead', createdAt: now, updatedAt: now })),
  };
  const deps = {
    getWaitlist: vi.fn<WaitlistAdminDeps['getWaitlist']>(() => Promise.resolve(waitlist)),
    getOutreach: vi.fn<WaitlistAdminDeps['getOutreach']>(() => Promise.resolve(outreach as unknown as OutreachStore)),
    now: () => NOW,
    log: vi.fn(),
  };
  return { rows, waitlist, outreach, deps };
}

const HANDLERS = [
  ['list', handleWaitlistList, 'GET'],
  ['update', handleWaitlistUpdate, 'PATCH'],
  ['promote', handleWaitlistPromote, 'POST'],
  ['delete', handleWaitlistEntry, 'DELETE'],
] as const;

describe.each(HANDLERS)('waitlist admin %s: guards', (_name, handle, method) => {
  it.each([
    [401, {}],
    [403, { 'x-ms-client-principal': principal(['authenticated']) }],
  ])('answers %i without touching a store', async (status, headers) => {
    const { deps } = setup();
    const res = await handle(
      req(method, { status: 'closed' }, { headers: { 'content-type': 'application/json', ...headers } }),
      { id: ID },
      deps,
    );
    expect(res.status).toBe(status);
    expect(deps.getWaitlist).not.toHaveBeenCalled();
    expect(deps.getOutreach).not.toHaveBeenCalled();
  });

  it('answers 405 for the wrong method without touching a store', async () => {
    const { deps } = setup();
    expect((await handle(req('PUT'), { id: ID }, deps)).status).toBe(405);
    expect(deps.getWaitlist).not.toHaveBeenCalled();
  });

  it('answers 503 when the waitlist store is not configured', async () => {
    const { deps } = setup();
    deps.getWaitlist.mockResolvedValue(null);
    const res = await handle(req(method, { status: 'closed' }), { id: ID }, deps);
    expect(res).toMatchObject({ status: 503, headers: { 'Cache-Control': 'no-store' } });
  });

  it('answers 500 on a storage throw and logs only the operation and status', async () => {
    const { deps, waitlist } = setup();
    const boom = Object.assign(new Error('ada@acme.example'), { statusCode: 503 });
    waitlist.list.mockRejectedValue(boom);
    waitlist.get.mockRejectedValue(boom);
    waitlist.deleteEntry.mockRejectedValue(boom);
    const res = await handle(req(method, { status: 'closed' }), { id: ID }, deps);
    expect(res.status).toBe(500);
    expect(deps.log.mock.calls).toEqual([
      ['waitlist admin: storage error', ({ GET: 'list', DELETE: 'delete' } as Record<string, string>)[method] ?? 'get', 503],
    ]);
  });
});

describe('waitlist admin list', () => {
  it('returns entries newest first', async () => {
    const at = (c: string, day: string) => makeEntry({ id: c.repeat(64), createdAt: `2026-12-${day}T00:00:00.000Z` });
    const { deps } = setup([at('a', '02'), at('b', '09'), at('c', '05')]);
    const res = await handleWaitlistList(req('GET'), {}, deps);
    expect(res.status).toBe(200);
    expect((res.jsonBody as { entries: WaitlistEntry[] }).entries.map((e) => e.id[0])).toEqual(['b', 'c', 'a']);
  });
});

describe('waitlist admin update', () => {
  it('applies only the present keys, sets updatedAt and saves', async () => {
    const before = makeEntry({ notes: 'keep me' });
    const { deps, waitlist } = setup([before]);
    const res = await handleWaitlistUpdate(req('PATCH', { status: 'call_booked', outcome: 'pilot' }), { id: ID }, deps);
    const expected = { ...before, status: 'call_booked', outcome: 'pilot', updatedAt: NOW_ISO };
    expect(res).toMatchObject({ status: 200 });
    expect(res.jsonBody).toEqual({ entry: expected });
    expect(waitlist.save).toHaveBeenCalledWith(expected);
  });

  it.each([
    ['invalid status', { status: 'bogus' }, { status: 'invalid' }],
    ['notes too long', { notes: 'x'.repeat(2001) }, { notes: 'too_long' }],
  ])('answers 400 for %s', async (_n, body, errors) => {
    const { deps, waitlist } = setup();
    const res = await handleWaitlistUpdate(req('PATCH', body), { id: ID }, deps);
    expect(res.status).toBe(400);
    expect(res.jsonBody).toEqual({ errors });
    expect(waitlist.save).not.toHaveBeenCalled();
  });

  it('answers 404 for a missing entry', async () => {
    const { deps, waitlist } = setup([]);
    expect((await handleWaitlistUpdate(req('PATCH', { status: 'closed' }), { id: ID }, deps)).status).toBe(404);
    expect(waitlist.save).not.toHaveBeenCalled();
  });

  it.each([undefined, 'abc', 'A'.repeat(64), 'a'.repeat(63), 'a'.repeat(65)])('answers 400 for the id %s', async (id) => {
    const { deps } = setup();
    expect((await handleWaitlistUpdate(req('PATCH', { status: 'closed' }), { id }, deps)).status).toBe(400);
    expect(deps.getWaitlist).not.toHaveBeenCalled();
  });

  it('answers 415 for a non-JSON content type and 400 for malformed JSON', async () => {
    const { deps, waitlist } = setup();
    const headers = { 'content-type': 'text/plain', 'x-ms-client-principal': principal(['admin']) };
    expect((await handleWaitlistUpdate(req('PATCH', { status: 'closed' }, { headers }), { id: ID }, deps)).status).toBe(415);
    expect((await handleWaitlistUpdate(req('PATCH', undefined, { text: '{' }), { id: ID }, deps)).status).toBe(400);
    expect(waitlist.save).not.toHaveBeenCalled();
  });
});

describe('waitlist admin delete', () => {
  const remove = (s: ReturnType<typeof setup>, id: string | undefined = ID) => handleWaitlistEntry(req('DELETE'), { id }, s.deps);

  it('removes the entry, answers 200 and leaves the outreach leads alone', async () => {
    const s = setup([makeEntry({ promotedLeadId: 'lead-1' })], [makeLead()]);
    const res = await remove(s);
    expect(res).toMatchObject({ status: 200, headers: { 'Cache-Control': 'no-store' } });
    expect(res.jsonBody).toEqual({ ok: true });
    expect(s.rows.size).toBe(0);
    expect(s.deps.getOutreach).not.toHaveBeenCalled();
  });

  it('answers 404 for an unknown id and 400 for a bad one', async () => {
    const s = setup([]);
    expect((await remove(s)).status).toBe(404);
    expect((await remove(s, 'nope')).status).toBe(400);
    expect(s.waitlist.deleteEntry).toHaveBeenCalledExactlyOnceWith(ID);
  });

  it('routes PATCH on the same entry function to the update', async () => {
    const s = setup();
    const res = await handleWaitlistEntry(req('PATCH', { status: 'closed' }), { id: ID }, s.deps);
    expect(res.status).toBe(200);
    expect(s.rows.get(ID)!.status).toBe('closed');
    expect(s.waitlist.deleteEntry).not.toHaveBeenCalled();
  });
});

describe('waitlist admin promote', () => {
  const promote = (s: ReturnType<typeof setup>) => handleWaitlistPromote(req('POST'), { id: ID }, s.deps);

  it('creates a lead with the mapped fields and notes, then marks the entry', async () => {
    const s = setup();
    const res = await promote(s);
    expect(s.outreach.createLead).toHaveBeenCalledExactlyOnceWith(
      {
        organization: 'acme.example',
        type: 'business',
        contactName: 'Ada Lovelace',
        email: 'ada@acme.example',
        website: '',
        country: '',
        status: 'new',
        notes:
          'Waitlist: hot 9; org: Business (51–500); stage: Team uses them without shared rules; tools: Claude Code, Azure; ' +
          'help: Adoption Sprint; start: This month; budget: —; ref: readme; goal: Ship faster',
        lastContactedAt: '',
        nextFollowUpAt: '',
        source: 'waitlist',
      },
      NOW_ISO,
    );
    const entry = makeEntry({ promotedLeadId: 'new-lead', status: 'contacted', updatedAt: NOW_ISO });
    expect(res.status).toBe(201);
    expect(res.jsonBody).toEqual({ entry, leadId: 'new-lead', created: true });
    expect(s.rows.get(ID)).toEqual(entry);
  });

  it('maps ministry, uses the name for free mail, keeps a non-new status and caps the notes', async () => {
    const s = setup([
      makeEntry({
        orgType: 'ministry',
        email: 'ada@gmail.com',
        status: 'closed',
        start: '',
        source: { ref: '', utmSource: '', utmCampaign: '' },
        goal: 'g'.repeat(LEAD_LIMITS.notes),
      }),
    ]);
    expect((await promote(s)).status).toBe(201);
    const input = s.outreach.createLead.mock.calls[0]![0];
    expect(input).toMatchObject({ type: 'ministry', organization: 'Ada Lovelace' });
    expect(input.notes).toContain('start: —; budget: —; ref: —; goal: g');
    expect(input.notes).toHaveLength(LEAD_LIMITS.notes);
    expect(s.rows.get(ID)!.status).toBe('closed');
  });

  it('returns the existing lead for the same email in another case, without creating one', async () => {
    const s = setup([makeEntry()], [makeLead({ id: 'other', email: 'x@y.example' }), makeLead({ email: 'ADA@Acme.Example' })]);
    const res = await promote(s);
    expect(res.status).toBe(200);
    expect(res.jsonBody).toEqual({ entry: makeEntry({ promotedLeadId: 'lead-1', updatedAt: NOW_ISO }), leadId: 'lead-1', created: false });
    expect(s.outreach.createLead).not.toHaveBeenCalled();
    expect(s.rows.get(ID)).toMatchObject({ promotedLeadId: 'lead-1', status: 'new' });
  });

  it('returns the lead named by promotedLeadId even when its email changed', async () => {
    const s = setup([makeEntry({ promotedLeadId: 'lead-1' })], [makeLead({ email: 'moved@acme.example' })]);
    const res = await promote(s);
    expect(res.status).toBe(200);
    expect(res.jsonBody).toMatchObject({ leadId: 'lead-1', created: false });
    expect(s.outreach.createLead).not.toHaveBeenCalled();
    expect(s.waitlist.save).not.toHaveBeenCalled();
  });

  it('replaces a stale promotedLeadId with the lead that matches the email', async () => {
    const s = setup([makeEntry({ promotedLeadId: 'gone', status: 'contacted' })], [makeLead()]);
    const res = await promote(s);
    expect(res.status).toBe(200);
    expect(res.jsonBody).toMatchObject({ leadId: 'lead-1', created: false, entry: { promotedLeadId: 'lead-1' } });
    expect(s.rows.get(ID)).toMatchObject({ promotedLeadId: 'lead-1', updatedAt: NOW_ISO });
    expect(s.outreach.createLead).not.toHaveBeenCalled();
  });

  it('creates a new lead when the promoted one was deleted', async () => {
    const s = setup([makeEntry({ promotedLeadId: 'gone', status: 'contacted' })]);
    expect((await promote(s)).status).toBe(201);
    expect(s.rows.get(ID)!.promotedLeadId).toBe('new-lead');
  });

  it('answers 400 and creates nothing when the lead fails validation', async () => {
    const s = setup([makeEntry({ email: 'ada@gmail.com', name: '' })]);
    const res = await promote(s);
    expect(res.status).toBe(400);
    expect(res.jsonBody).toEqual({ errors: { organization: 'required' } });
    expect(s.outreach.createLead).not.toHaveBeenCalled();
    expect(s.waitlist.save).not.toHaveBeenCalled();
  });

  it('answers 404 for a missing entry, 400 for a bad id and 503 without the outreach store', async () => {
    const s = setup([]);
    expect((await promote(s)).status).toBe(404);
    expect((await handleWaitlistPromote(req('POST'), { id: 'nope' }, s.deps)).status).toBe(400);
    s.deps.getOutreach.mockResolvedValue(null);
    expect((await promote(s)).status).toBe(503);
    expect(s.outreach.createLead).not.toHaveBeenCalled();
  });
});
