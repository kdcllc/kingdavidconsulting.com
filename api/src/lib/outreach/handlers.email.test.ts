// Unit tests for the proposal-email handlers over an in-memory store and a fake mailer (no Azure, no network).
import { describe, expect, it } from 'vitest';
import type { EmailMessage } from '@azure/communication-email';
import type { Activity, ActivityInput, Lead, LeadInput } from '../../shared/outreach.js';
import type { Req } from '../http.js';
import { MailThrottledError } from '../mailer.js';
import { readEmailConfig, type EmailConfig } from './email.js';
import { handleEmail, handleEmailPreview, previewEmail, sendEmail, type OutreachDeps } from './handlers.js';
import type { OutreachStore } from './store.js';

const ADMIN = Buffer.from(
  JSON.stringify({ identityProvider: 'aad', userId: 'u1', userDetails: 'owner@example.test', userRoles: ['authenticated', 'admin'] }),
).toString('base64');
const NOT_ADMIN = Buffer.from(JSON.stringify({ identityProvider: 'aad', userDetails: 'x', userRoles: ['authenticated'] })).toString(
  'base64',
);
const MISSING_ID = '11111111-2222-4333-8444-555555555555';
const CONFIG = readEmailConfig({
  OUTREACH_MAIL_FROM: 'sender@example.test',
  OUTREACH_SENDER_NAME: 'Test Sender',
  OUTREACH_REPLY_TO: 'replies@example.test',
  OUTREACH_POSTAL_ADDRESS: '1 Test Street',
  UNSUBSCRIBE_SECRET: 'unit-test-secret',
}) as EmailConfig;

function memoryStore() {
  const leads = new Map<string, Lead>();
  const acts = new Map<string, Activity[]>();
  let seq = 0;
  const id = () => `00000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`;
  const store: OutreachStore & { calls: number } = {
    calls: 0,
    listLeads() {
      store.calls++;
      return Promise.resolve([...leads.values()]);
    },
    getLead(leadId) {
      store.calls++;
      return Promise.resolve(leads.get(leadId) ?? null);
    },
    createLead(input: LeadInput, now) {
      store.calls++;
      const lead: Lead = { ...input, id: id(), createdAt: now, updatedAt: now };
      leads.set(lead.id, lead);
      return Promise.resolve(lead);
    },
    async createLeads(inputs, now) {
      return Promise.all(inputs.map((input) => store.createLead(input, now)));
    },
    saveLead(lead) {
      store.calls++;
      leads.set(lead.id, { ...lead });
      return Promise.resolve();
    },
    deleteLead(leadId) {
      store.calls++;
      leads.delete(leadId);
      acts.delete(leadId);
      return Promise.resolve();
    },
    listActivities(leadId) {
      store.calls++;
      return Promise.resolve([...(acts.get(leadId) ?? [])]);
    },
    addActivity(leadId, input: ActivityInput, now) {
      store.calls++;
      const a: Activity = { ...input, id: id(), leadId, createdAt: now };
      acts.set(leadId, [a, ...(acts.get(leadId) ?? [])]);
      return Promise.resolve(a);
    },
  };
  return { store, leads, acts };
}

function harness(opts: { configured?: boolean; sendError?: Error } = {}) {
  const mem = memoryStore();
  const sent: EmailMessage[] = [];
  const logs: unknown[][] = [];
  const deps: OutreachDeps = {
    getStore: () => Promise.resolve(mem.store),
    now: () => Date.parse('2026-12-15T10:00:00.000Z'),
    log: (...a: unknown[]) => void logs.push(a),
    getEmail: () =>
      Promise.resolve(
        opts.configured === false
          ? null
          : {
              config: CONFIG,
              mailer: {
                send(m: EmailMessage) {
                  if (opts.sendError) return Promise.reject(opts.sendError);
                  sent.push(m);
                  return Promise.resolve();
                },
              },
            },
      ),
  };
  return { ...mem, sent, logs, deps };
}

const baseLead: LeadInput = {
  organization: 'Beth Shalom',
  type: 'ministry',
  contactName: 'Dana',
  email: 'dana@example.org',
  website: '',
  country: '',
  status: 'new',
  notes: 'private-note-text',
  lastContactedAt: '',
  nextFollowUpAt: '',
  source: '',
};

async function seed(h: ReturnType<typeof harness>, over: Partial<LeadInput> = {}): Promise<Lead> {
  return h.store.createLead({ ...baseLead, ...over }, '2026-12-01T00:00:00.000Z');
}

const draft = { subject: 'Hello Dana', body: 'Hi Dana,\n\nA short note.', proposalUrl: 'https://example.com/p' };

function request(method: string, body: unknown, principal = ADMIN): Req {
  return {
    method,
    headers: { 'x-ms-client-principal': principal, 'content-type': 'application/json' },
    text: JSON.stringify(body),
  };
}

describe('email routes: access and checks', () => {
  for (const [name, handler] of [
    ['previewEmail', previewEmail],
    ['sendEmail', sendEmail],
  ] as const) {
    it(`${name}: 401 and 403 before anything else`, async () => {
      const h = harness();
      const lead = await seed(h);
      const before = h.store.calls;
      expect((await handler(request('POST', draft, ''), { id: lead.id }, h.deps)).status).toBe(401);
      expect((await handler(request('POST', draft, NOT_ADMIN), { id: lead.id }, h.deps)).status).toBe(403);
      expect(h.store.calls).toBe(before);
      expect(h.sent).toHaveLength(0);
    });

    it(`${name}: 404 for a bad or unknown id, 400 for a bad draft, 503 when not configured`, async () => {
      const h = harness();
      expect((await handler(request('POST', draft), { id: 'not-a-uuid' }, h.deps)).status).toBe(404);
      expect((await handler(request('POST', draft), { id: MISSING_ID }, h.deps)).status).toBe(404);
      const lead = await seed(h);
      const bad = await handler(request('POST', { ...draft, subject: 'a\nb' }), { id: lead.id }, h.deps);
      expect(bad).toMatchObject({ status: 400, jsonBody: { errors: { subject: 'invalid' } } });
      const off = harness({ configured: false });
      const offLead = await seed(off);
      expect(await handler(request('POST', draft), { id: offLead.id }, off.deps)).toMatchObject({
        status: 503,
        jsonBody: { error: 'email_not_configured' },
      });
      expect(h.sent).toHaveLength(0);
    });

    it(`${name}: 422 for do not contact and for no email`, async () => {
      const h = harness();
      const dnc = await seed(h, { status: 'do_not_contact' });
      const none = await seed(h, { email: '' });
      expect(await handler(request('POST', draft), { id: dnc.id }, h.deps)).toMatchObject({
        status: 422,
        jsonBody: { error: 'do_not_contact' },
      });
      expect(await handler(request('POST', draft), { id: none.id }, h.deps)).toMatchObject({
        status: 422,
        jsonBody: { error: 'no_email' },
      });
      expect(h.sent).toHaveLength(0);
    });
  }

  it('routers answer 405 for other methods', async () => {
    const h = harness();
    const lead = await seed(h);
    expect((await handleEmailPreview(request('GET', draft), { id: lead.id }, h.deps)).status).toBe(405);
    expect((await handleEmail(request('PUT', draft), { id: lead.id }, h.deps)).status).toBe(405);
  });
});

describe('previewEmail', () => {
  it('returns the exact email and the last recent email date, and sends nothing', async () => {
    const h = harness();
    const lead = await seed(h);
    const r = await previewEmail(request('POST', draft), { id: lead.id }, h.deps);
    expect(r.status).toBe(200);
    const p = (r.jsonBody as { preview: Record<string, string> }).preview;
    expect(p).toMatchObject({
      to: 'dana@example.org',
      from: 'Test Sender <sender@example.test>',
      replyTo: 'replies@example.test',
      subject: 'Hello Dana',
      recentlyEmailedOn: '',
    });
    expect(p.text?.startsWith('Hi Dana,\n\nA short note.\n\nProposal: https://example.com/p\n\nTest Sender\n')).toBe(true);
    await h.store.addActivity(lead.id, { kind: 'email', date: '2026-12-10', summary: 's' }, '2026-12-10T00:00:00.000Z');
    const again = await previewEmail(request('POST', draft), { id: lead.id }, h.deps);
    expect((again.jsonBody as { preview: { recentlyEmailedOn: string } }).preview.recentlyEmailedOn).toBe('2026-12-10');
    expect(h.sent).toHaveLength(0);
  });
});

describe('sendEmail', () => {
  it('sends one message to the lead, logs an email entry, sets last contacted and moves new to contacted', async () => {
    const h = harness();
    const lead = await seed(h);
    const r = await sendEmail(request('POST', draft), { id: lead.id }, h.deps);
    expect(r.status).toBe(201);
    expect(h.sent).toHaveLength(1);
    expect(h.sent[0]?.recipients).toEqual({ to: [{ address: 'dana@example.org' }] });
    const out = r.jsonBody as { activity: Activity; lead: Lead };
    expect(out.activity).toMatchObject({
      kind: 'email',
      date: '2026-12-15',
      summary: 'Sent "Hello Dana"\nProposal: https://example.com/p',
    });
    expect(out.lead).toMatchObject({ status: 'contacted', lastContactedAt: '2026-12-15' });
    expect(h.leads.get(lead.id)).toMatchObject({ status: 'contacted', lastContactedAt: '2026-12-15' });
  });

  it('answers 409 for a recent email unless confirmRecent is true', async () => {
    const h = harness();
    const lead = await seed(h);
    await h.store.addActivity(lead.id, { kind: 'email', date: '2026-12-08', summary: 's' }, '2026-12-08T00:00:00.000Z');
    const blocked = await sendEmail(request('POST', draft), { id: lead.id }, h.deps);
    expect(blocked).toMatchObject({ status: 409, jsonBody: { error: 'recently_emailed', lastEmailedOn: '2026-12-08' } });
    const truthy = await sendEmail(request('POST', { ...draft, confirmRecent: 'yes' }), { id: lead.id }, h.deps);
    expect(truthy.status).toBe(409);
    expect(h.sent).toHaveLength(0);
    const ok = await sendEmail(request('POST', { ...draft, confirmRecent: true }), { id: lead.id }, h.deps);
    expect(ok.status).toBe(201);
    expect(h.sent).toHaveLength(1);
  });

  it('answers 429 when throttled and 502 on other send errors, logging nothing on the lead', async () => {
    for (const [sendError, status, code] of [
      [new MailThrottledError(), 429, 'busy'],
      [Object.assign(new Error('boom dana@example.org'), { statusCode: 400 }), 502, 'send_failed'],
    ] as const) {
      const h = harness({ sendError });
      const lead = await seed(h);
      const r = await sendEmail(request('POST', draft), { id: lead.id }, h.deps);
      expect(r).toMatchObject({ status, jsonBody: { error: code } });
      expect(h.acts.get(lead.id) ?? []).toHaveLength(0);
      expect(h.leads.get(lead.id)).toMatchObject({ status: 'new', lastContactedAt: '' });
    }
  });

  it('keeps names, emails, notes and the message out of the logs', async () => {
    const h = harness({ sendError: new Error('dana@example.org failed') });
    const lead = await seed(h);
    await sendEmail(request('POST', draft), { id: lead.id }, h.deps);
    const ok = harness();
    const okLead = await seed(ok);
    await sendEmail(request('POST', draft), { id: okLead.id }, ok.deps);
    const text = JSON.stringify([...h.logs, ...ok.logs]);
    for (const s of ['dana@example.org', 'Dana', 'Beth Shalom', 'private-note-text', 'Hello Dana', 'A short note']) {
      expect(text).not.toContain(s);
    }
  });
});
