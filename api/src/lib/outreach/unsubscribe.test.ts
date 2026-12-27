// Unit tests for the anonymous unsubscribe page over an in-memory store.
import { describe, expect, it } from 'vitest';
import type { Activity, ActivityInput, Lead } from '../../shared/outreach.js';
import { unsubscribeToken } from './email.js';
import type { OutreachStore } from './store.js';
import { UNSUBSCRIBE_NOTE, handleUnsubscribe, type UnsubscribeDeps } from './unsubscribe.js';

const SECRET = 'unit-test-secret';
const LEAD_ID = '00000000-0000-4000-8000-000000000001';

function setup(opts: { secret?: string; store?: 'none' | 'throws' } = {}) {
  const lead: Lead = {
    id: LEAD_ID,
    organization: 'Beth Shalom',
    type: 'ministry',
    contactName: 'Dana',
    email: 'dana@example.org',
    website: '',
    country: '',
    status: 'contacted',
    notes: '',
    lastContactedAt: '2026-12-10',
    nextFollowUpAt: '',
    source: '',
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  };
  const leads = new Map<string, Lead>([[LEAD_ID, lead]]);
  const acts: Activity[] = [];
  const logs: unknown[][] = [];
  const fail = () => {
    if (opts.store === 'throws') throw Object.assign(new Error('table down'), { statusCode: 503 });
  };
  const store = {
    getLead(id: string) {
      fail();
      return Promise.resolve(leads.get(id) ?? null);
    },
    saveLead(l: Lead) {
      fail();
      leads.set(l.id, { ...l });
      return Promise.resolve();
    },
    addActivity(leadId: string, input: ActivityInput, now: string) {
      fail();
      const a: Activity = { ...input, id: `a${acts.length + 1}`, leadId, createdAt: now };
      acts.push(a);
      return Promise.resolve(a);
    },
  } as unknown as OutreachStore;
  const deps: UnsubscribeDeps = {
    secret: 'secret' in opts ? opts.secret : SECRET,
    getStore: () => Promise.resolve(opts.store === 'none' ? null : store),
    now: () => Date.parse('2026-12-15T12:00:00.000Z'),
    log: (...a: unknown[]) => void logs.push(a),
  };
  return { deps, leads, acts, logs };
}

const token = unsubscribeToken(SECRET, LEAD_ID);
const HTML_HEADERS = {
  'Content-Type': 'text/html; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow',
};

describe('handleUnsubscribe', () => {
  it('GET shows a confirm form with the token and changes nothing', async () => {
    const s = setup();
    const r = await handleUnsubscribe({ method: 'GET', token }, s.deps);
    expect(r.status).toBe(200);
    expect(r.headers).toMatchObject(HTML_HEADERS);
    expect(r.body).toContain('<form method="post" action="/api/unsubscribe">');
    expect(r.body).toContain(`name="t" value="${token}"`);
    expect(r.body).toContain('noindex');
    expect(s.leads.get(LEAD_ID)?.status).toBe('contacted');
    expect(s.acts).toHaveLength(0);
  });

  it('GET escapes whatever token it is given', async () => {
    const r = await handleUnsubscribe({ method: 'GET', token: '"><script>x</script>' }, setup().deps);
    expect(r.body).not.toContain('<script>x');
    expect(r.body).toContain('&quot;&gt;&lt;script&gt;');
  });

  it('POST with a valid token marks the lead do not contact and adds a note, once', async () => {
    const s = setup();
    const r = await handleUnsubscribe({ method: 'POST', token }, s.deps);
    expect(r.status).toBe(200);
    expect(r.headers).toMatchObject(HTML_HEADERS);
    expect(r.body).toContain('You are unsubscribed');
    expect(s.leads.get(LEAD_ID)).toMatchObject({ status: 'do_not_contact', updatedAt: '2026-12-15T12:00:00.000Z' });
    expect(s.acts).toEqual([
      { kind: 'note', date: '2026-12-15', summary: UNSUBSCRIBE_NOTE, id: 'a1', leadId: LEAD_ID, createdAt: '2026-12-15T12:00:00.000Z' },
    ]);
    // A mail app's one-click POST after the person already confirmed changes nothing more.
    const again = await handleUnsubscribe({ method: 'post', token }, s.deps);
    expect(again.status).toBe(200);
    expect(s.acts).toHaveLength(1);
  });

  it('POST with a bad or other-secret token shows the same page and changes nothing', async () => {
    const s = setup();
    const good = await handleUnsubscribe(
      { method: 'POST', token: unsubscribeToken(SECRET, '00000000-0000-4000-8000-000000000099') },
      setup().deps,
    );
    for (const bad of ['', 'junk', unsubscribeToken('other', LEAD_ID), token.slice(0, -2)]) {
      const r = await handleUnsubscribe({ method: 'POST', token: bad }, s.deps);
      expect(r).toEqual(good);
    }
    expect(s.leads.get(LEAD_ID)?.status).toBe('contacted');
    expect(s.acts).toHaveLength(0);
  });

  it('answers 405 with Allow for other methods', async () => {
    const r = await handleUnsubscribe({ method: 'DELETE', token }, setup().deps);
    expect(r.status).toBe(405);
    expect(r.headers).toMatchObject({ ...HTML_HEADERS, Allow: 'GET, POST' });
  });

  it('answers 503 when not configured and 500 on a storage error, logging no lead data', async () => {
    const off = setup({ secret: '' });
    expect((await handleUnsubscribe({ method: 'GET', token }, off.deps)).status).toBe(503);
    expect((await handleUnsubscribe({ method: 'POST', token }, setup({ store: 'none' }).deps)).status).toBe(503);
    const broken = setup({ store: 'throws' });
    const r = await handleUnsubscribe({ method: 'POST', token }, broken.deps);
    expect(r.status).toBe(500);
    expect(r.headers).toMatchObject(HTML_HEADERS);
    expect(JSON.stringify(broken.logs)).not.toContain(LEAD_ID);
    expect(JSON.stringify(broken.logs)).not.toContain('dana@example.org');
  });
});
