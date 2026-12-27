// Unit tests for the outreach handlers over in-memory TableLike fakes (no Azure SDK, no network).
import type { TransactionAction } from '@azure/data-tables';
import { describe, expect, it } from 'vitest';
import { IMPORT_MAX_ROWS, type Activity, type Lead } from '../../shared/outreach.js';
import type { Req, Res } from '../http.js';
import {
  createActivity,
  createLead,
  deleteLead,
  handleActivities,
  handleImport,
  handleLead,
  handleLeads,
  importLeads,
  listActivities,
  listLeads,
  updateLead,
  type OutreachDeps,
} from './handlers.js';
import { createOutreachStore, entityToLead, LEAD_PK, type Entity, type OutreachStore, type OutreachTableLike } from './store.js';

// ---------------------------------------------------------------------------
// In-memory fakes and request builders
// ---------------------------------------------------------------------------

interface FakeTable extends OutreachTableLike {
  rows: Map<string, Entity>;
  /** Number of table calls made so far. */
  calls: number;
  /** When set, every table call throws this error. */
  failWith?: Error;
}

function fakeTable(): FakeTable {
  const rows = new Map<string, Entity>();
  const key = (pk: string, rk: string) => `${pk}\u0000${rk}`;
  const t: FakeTable = {
    rows,
    calls: 0,
    getEntity(pk, rk) {
      t.calls += 1;
      if (t.failWith) return Promise.reject(t.failWith);
      const e = rows.get(key(pk, rk));
      if (!e) return Promise.reject(Object.assign(new Error('ResourceNotFound'), { statusCode: 404 }));
      return Promise.resolve({ ...e });
    },
    upsertEntity(entity) {
      t.calls += 1;
      if (t.failWith) return Promise.reject(t.failWith);
      rows.set(key(String(entity.partitionKey), String(entity.rowKey)), { ...entity });
      return Promise.resolve();
    },
    deleteEntity(pk, rk) {
      t.calls += 1;
      if (t.failWith) return Promise.reject(t.failWith);
      if (!rows.delete(key(pk, rk))) return Promise.reject(Object.assign(new Error('ResourceNotFound'), { statusCode: 404 }));
      return Promise.resolve();
    },
    submitTransaction(actions: TransactionAction[]) {
      t.calls += 1;
      if (t.failWith) return Promise.reject(t.failWith);
      if (actions.length === 0 || actions.length > 100) return Promise.reject(new Error('invalid batch size'));
      if (new Set(actions.map(([, e]) => e.partitionKey)).size !== 1) return Promise.reject(new Error('mixed partitions'));
      const next = new Map(rows);
      for (const [kind, e] of actions) {
        const k = key(e.partitionKey, e.rowKey);
        if (kind === 'delete') {
          if (!next.delete(k)) return Promise.reject(Object.assign(new Error('ResourceNotFound'), { statusCode: 404 }));
        } else if (kind === 'create' && next.has(k)) {
          return Promise.reject(Object.assign(new Error('EntityAlreadyExists'), { statusCode: 409 }));
        } else next.set(k, { ...e });
      }
      rows.clear();
      for (const [k, e] of next) rows.set(k, e);
      return Promise.resolve();
    },
    listEntities({ queryOptions: { filter } }) {
      t.calls += 1;
      const m = /^PartitionKey eq '((?:[^']|'')*)'$/.exec(filter);
      if (!m) throw new Error(`unsupported filter: ${filter}`);
      const pk = (m[1] ?? '').replace(/''/g, "'");
      const fail = t.failWith;
      return (async function* () {
        await Promise.resolve();
        if (fail) throw fail;
        for (const e of [...rows.values()]) if (e.partitionKey === pk) yield { ...e };
      })();
    },
  };
  return t;
}

let seq = 0;
/** Deterministic uuid-shaped ids. */
const seqId = (): string => {
  seq += 1;
  return `00000000-0000-4000-8000-${String(seq).padStart(12, '0')}`;
};

const ADMIN = Buffer.from(
  JSON.stringify({ identityProvider: 'aad', userId: 'u1', userDetails: 'owner@example.test', userRoles: ['authenticated', 'admin'] }),
).toString('base64');

interface Harness {
  leads: FakeTable;
  activities: FakeTable;
  store: OutreachStore;
  deps: OutreachDeps;
  log: { calls: unknown[][] } & ((...a: unknown[]) => void);
  setNow(iso: string): void;
  /** Total table calls across both tables. */
  calls(): number;
}

function harness(opts: { configured?: boolean } = {}): Harness {
  const leads = fakeTable();
  const activities = fakeTable();
  const store = createOutreachStore({ leads, activities, newId: seqId });
  let now = Date.parse('2026-12-01T10:00:00.000Z');
  const calls: unknown[][] = [];
  const log = Object.assign((...a: unknown[]) => void calls.push(a), { calls });
  const deps: OutreachDeps = {
    getStore: () => Promise.resolve(opts.configured === false ? null : store),
    now: () => now,
    log,
  };
  return {
    leads,
    activities,
    store,
    deps,
    log,
    setNow: (iso) => {
      now = Date.parse(iso);
    },
    calls: () => leads.calls + activities.calls,
  };
}

function request(method: string, body?: unknown, headers: Record<string, string> = {}): Req {
  const h: Record<string, string> = { 'x-ms-client-principal': ADMIN, ...headers };
  if (body !== undefined && !('content-type' in h)) h['content-type'] = 'application/json';
  return {
    method,
    headers: h,
    text: body === undefined ? '' : typeof body === 'string' ? body : JSON.stringify(body),
  };
}

const NO_STORE = { 'Cache-Control': 'no-store' };
const PRINCIPAL_NO_ADMIN = Buffer.from(
  JSON.stringify({ identityProvider: 'aad', userDetails: 'x', userRoles: ['authenticated'] }),
).toString('base64');
const MISSING_ID = '11111111-2222-4333-8444-555555555555';

const acme = {
  organization: 'Acme Ministries',
  type: 'Ministry',
  contactName: 'Pat Example',
  email: 'Pat@Acme.example',
  website: 'acme.example',
  country: 'Israel',
  status: 'new',
  notes: 'secret-note-text',
  lastContactedAt: '',
  nextFollowUpAt: '2026-12-05',
  source: 'list A',
};

async function created(h: Harness, body: Record<string, unknown> = acme): Promise<Lead> {
  const r = await createLead(request('POST', body), {}, h.deps);
  expect(r.status).toBe(201);
  return (r.jsonBody as { lead: Lead }).lead;
}

const expectNoStore = (r: Res) => expect(r.headers).toMatchObject(NO_STORE);

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('admin principal check (every handler)', () => {
  const all = [
    ['listLeads', listLeads, 'GET', {}],
    ['createLead', createLead, 'POST', {}],
    ['updateLead', updateLead, 'PUT', { id: MISSING_ID }],
    ['deleteLead', deleteLead, 'DELETE', { id: MISSING_ID }],
    ['listActivities', listActivities, 'GET', { id: MISSING_ID }],
    ['createActivity', createActivity, 'POST', { id: MISSING_ID }],
    ['importLeads', importLeads, 'POST', {}],
  ] as const;

  for (const [name, handler, method, params] of all) {
    it(`${name}: 401 without a principal, 403 without the admin role, no table call`, async () => {
      const h = harness();
      const body = method === 'POST' || method === 'PUT' ? acme : undefined;
      const anon = await handler(request(method, body, { 'x-ms-client-principal': '' }), params, h.deps);
      expect(anon).toMatchObject({ status: 401, jsonBody: { error: 'Unauthorized' } });
      expectNoStore(anon);
      const user = await handler(request(method, body, { 'x-ms-client-principal': PRINCIPAL_NO_ADMIN }), params, h.deps);
      expect(user).toMatchObject({ status: 403, jsonBody: { error: 'Forbidden' } });
      expectNoStore(user);
      expect(h.calls()).toBe(0);
    });
  }

  it('admin gets 200 on list', async () => {
    const h = harness();
    const r = await listLeads(request('GET'), {}, h.deps);
    expect(r).toMatchObject({ status: 200, jsonBody: { leads: [] } });
    expectNoStore(r);
  });
});

describe('lead CRUD', () => {
  it('round-trips create, list, update and delete; delete removes the activities', async () => {
    const h = harness();
    const lead = await created(h);
    expect(lead).toMatchObject({
      organization: 'Acme Ministries',
      type: 'ministry',
      email: 'pat@acme.example',
      website: 'https://acme.example',
      status: 'new',
      createdAt: '2026-12-01T10:00:00.000Z',
      updatedAt: '2026-12-01T10:00:00.000Z',
    });
    expect(lead.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(h.leads.rows.get(`${LEAD_PK}\u0000${lead.id}`)).toMatchObject({ partitionKey: 'lead', rowKey: lead.id });

    h.setNow('2026-12-02T09:00:00.000Z');
    const other = await created(h, { organization: 'Beta Co' });

    const list = await listLeads(request('GET'), {}, h.deps);
    expect((list.jsonBody as { leads: Lead[] }).leads.map((l) => l.id)).toEqual([other.id, lead.id]);

    h.setNow('2026-12-03T08:00:00.000Z');
    const put = await updateLead(request('PUT', { ...acme, status: 'Replied', notes: 'changed' }), { id: lead.id }, h.deps);
    expect(put.status).toBe(200);
    expectNoStore(put);
    const updated = (put.jsonBody as { lead: Lead }).lead;
    expect(updated).toMatchObject({
      id: lead.id,
      createdAt: lead.createdAt,
      updatedAt: '2026-12-03T08:00:00.000Z',
      status: 'replied',
      notes: 'changed',
    });
    const relist = await listLeads(request('GET'), {}, h.deps);
    expect((relist.jsonBody as { leads: Lead[] }).leads.map((l) => l.id)).toEqual([lead.id, other.id]);

    await createActivity(request('POST', { kind: 'email', date: '2026-12-01', summary: 'hello' }), { id: lead.id }, h.deps);
    await createActivity(request('POST', { kind: 'note', date: '2026-12-02', summary: '' }), { id: lead.id }, h.deps);
    await createActivity(request('POST', { kind: 'call', date: '2026-12-02' }), { id: other.id }, h.deps);
    expect(h.activities.rows.size).toBe(3);

    const del = await deleteLead(request('DELETE'), { id: lead.id }, h.deps);
    expect(del).toEqual({ status: 204, headers: NO_STORE });
    expect([...h.activities.rows.values()].map((e) => e.partitionKey)).toEqual([other.id]);
    expect((await updateLead(request('PUT', acme), { id: lead.id }, h.deps)).status).toBe(404);
    expect((await deleteLead(request('DELETE'), { id: lead.id }, h.deps)).status).toBe(404);
    expect((await listActivities(request('GET'), { id: lead.id }, h.deps)).status).toBe(404);
  });

  it('POST returns 400 { errors } for an invalid lead and stores nothing', async () => {
    const h = harness();
    const r = await createLead(request('POST', { organization: '', email: 'nope', type: 'alien' }), {}, h.deps);
    expect(r).toMatchObject({ status: 400, jsonBody: { errors: { organization: 'required', email: 'invalid', type: 'invalid' } } });
    expectNoStore(r);
    expect(h.leads.rows.size).toBe(0);
  });

  it('PUT validates and returns 400 { errors } for an existing lead', async () => {
    const h = harness();
    const lead = await created(h);
    const r = await updateLead(request('PUT', { ...acme, nextFollowUpAt: '2026-02-30' }), { id: lead.id }, h.deps);
    expect(r).toMatchObject({ status: 400, jsonBody: { errors: { nextFollowUpAt: 'invalid' } } });
  });

  it('PUT and DELETE return 404 for a missing uuid', async () => {
    const h = harness();
    expect(await updateLead(request('PUT', acme), { id: MISSING_ID }, h.deps)).toMatchObject({
      status: 404,
      jsonBody: { error: 'Lead not found' },
    });
    expect((await deleteLead(request('DELETE'), { id: MISSING_ID }, h.deps)).status).toBe(404);
  });

  it('a non-uuid id returns 404 without any table call', async () => {
    const h = harness();
    for (const id of [
      undefined,
      '',
      'abc',
      "x' or PartitionKey ne '",
      '11111111-2222-4333-8444-55555555555Z',
      'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee'.toUpperCase(),
    ]) {
      const params = { id };
      for (const r of [
        await updateLead(request('PUT', acme), params, h.deps),
        await deleteLead(request('DELETE'), params, h.deps),
        await listActivities(request('GET'), params, h.deps),
        await createActivity(request('POST', { kind: 'note', date: '2026-12-01' }), params, h.deps),
      ]) {
        expect(r).toMatchObject({ status: 404, headers: NO_STORE });
      }
    }
    expect(h.calls()).toBe(0);
  });
});

describe('request body rules', () => {
  it('415 for a non-JSON content type before parsing, with no table call', async () => {
    const h = harness();
    const lead = await created(h);
    const before = h.calls();
    const plain = { 'content-type': 'text/plain' };
    const form = { 'content-type': 'application/x-www-form-urlencoded' };
    for (const r of [
      await createLead(request('POST', 'organization=Evil', plain), {}, h.deps),
      await createLead(request('POST', JSON.stringify(acme), form), {}, h.deps),
      await createLead(request('POST', JSON.stringify(acme), { 'content-type': '' }), {}, h.deps),
      await updateLead(request('PUT', JSON.stringify(acme), plain), { id: lead.id }, h.deps),
      await createActivity(request('POST', '{"kind":"note","date":"2026-12-01"}', plain), { id: lead.id }, h.deps),
      await importLeads(request('POST', '{"leads":[]}', plain), {}, h.deps),
    ]) {
      expect(r).toMatchObject({ status: 415, headers: NO_STORE, jsonBody: { error: expect.any(String) as string } });
    }
    expect(h.calls()).toBe(before);
  });

  it('accepts application/json with parameters, in any case', async () => {
    const h = harness();
    const r = await createLead(request('POST', acme, { 'content-type': 'Application/JSON; charset=utf-8' }), {}, h.deps);
    expect(r.status).toBe(201);
  });

  it('400 { error } for malformed JSON with no table call', async () => {
    const h = harness();
    const r = await createLead(request('POST', '{"organization":'), {}, h.deps);
    expect(r).toMatchObject({ status: 400, headers: NO_STORE, jsonBody: { error: 'Invalid JSON' } });
    expect(h.calls()).toBe(0);
  });

  it('413 for a body toReq flagged as too large', async () => {
    const h = harness();
    const big: Req = { method: 'POST', headers: { 'x-ms-client-principal': ADMIN, 'content-type': 'application/json' }, tooLarge: true };
    expect(await createLead(big, {}, h.deps)).toMatchObject({ status: 413, headers: NO_STORE });
    expect(h.calls()).toBe(0);
  });
});

describe('activities', () => {
  it('a contact activity sets lastContactedAt and moves new → contacted; a note does not', async () => {
    const h = harness();
    const lead = await created(h);
    h.setNow('2026-12-04T12:00:00.000Z');

    const note = await createActivity(request('POST', { kind: 'note', date: '2026-12-04', summary: 'thinking' }), { id: lead.id }, h.deps);
    expect(note.status).toBe(201);
    expectNoStore(note);
    expect((note.jsonBody as { lead: Lead }).lead).toMatchObject({ status: 'new', lastContactedAt: '', updatedAt: lead.updatedAt });

    const email = await createActivity(request('POST', { kind: 'Email', date: '2026-12-03', summary: 'intro' }), { id: lead.id }, h.deps);
    expect(email.status).toBe(201);
    const body = email.jsonBody as { activity: Activity; lead: Lead };
    expect(body.activity).toMatchObject({
      leadId: lead.id,
      kind: 'email',
      date: '2026-12-03',
      summary: 'intro',
      createdAt: '2026-12-04T12:00:00.000Z',
    });
    expect(body.lead).toMatchObject({ status: 'contacted', lastContactedAt: '2026-12-03', updatedAt: '2026-12-04T12:00:00.000Z' });
    expect(entityToLead(h.leads.rows.get(`${LEAD_PK}\u0000${lead.id}`)!)).toMatchObject({
      status: 'contacted',
      lastContactedAt: '2026-12-03',
    });
    expect(h.activities.rows.has(`${lead.id}\u00002026-12-03_${body.activity.id}`)).toBe(true);

    // An older call keeps the later lastContactedAt; a newer meeting moves it forward.
    const older = await createActivity(request('POST', { kind: 'call', date: '2026-11-20' }), { id: lead.id }, h.deps);
    expect((older.jsonBody as { lead: Lead }).lead.lastContactedAt).toBe('2026-12-03');
    const newer = await createActivity(request('POST', { kind: 'meeting', date: '2026-12-10' }), { id: lead.id }, h.deps);
    expect((newer.jsonBody as { lead: Lead }).lead.lastContactedAt).toBe('2026-12-10');
  });

  it('contact does not move a status other than new', async () => {
    const h = harness();
    const lead = await created(h, { ...acme, status: 'proposal' });
    const r = await createActivity(request('POST', { kind: 'call', date: '2026-12-01' }), { id: lead.id }, h.deps);
    expect((r.jsonBody as { lead: Lead }).lead).toMatchObject({ status: 'proposal', lastContactedAt: '2026-12-01' });
  });

  it('lists activities sorted by date desc, then createdAt desc', async () => {
    const h = harness();
    const lead = await created(h);
    const add = async (date: string, at: string, summary: string) => {
      h.setNow(at);
      expect((await createActivity(request('POST', { kind: 'note', date, summary }), { id: lead.id }, h.deps)).status).toBe(201);
    };
    await add('2026-12-01', '2026-12-01T09:00:00.000Z', 'a');
    await add('2026-12-03', '2026-12-03T09:00:00.000Z', 'b');
    await add('2026-12-01', '2026-12-05T09:00:00.000Z', 'c');
    const r = await listActivities(request('GET'), { id: lead.id }, h.deps);
    expect(r.status).toBe(200);
    expectNoStore(r);
    expect((r.jsonBody as { activities: Activity[] }).activities.map((a) => a.summary)).toEqual(['b', 'c', 'a']);
  });

  it('400 { errors } for an invalid activity; 404 for a missing lead', async () => {
    const h = harness();
    const lead = await created(h);
    const bad = await createActivity(request('POST', { kind: 'fax', date: 'tomorrow' }), { id: lead.id }, h.deps);
    expect(bad).toMatchObject({ status: 400, jsonBody: { errors: { kind: 'invalid', date: 'invalid' } } });
    expect(h.activities.rows.size).toBe(0);
    const missing = await createActivity(request('POST', { kind: 'note', date: '2026-12-01' }), { id: MISSING_ID }, h.deps);
    expect(missing.status).toBe(404);
    expect(h.activities.rows.size).toBe(0);
  });
});

describe('import', () => {
  it('creates valid rows, skips duplicates by email (existing and in-batch) and by organization+website, reports row errors', async () => {
    const h = harness();
    await created(h); // pat@acme.example, Acme Ministries, https://acme.example
    await created(h, { organization: 'NoMail Org', website: 'nomail.example' });
    const rows: unknown[] = [
      { organization: 'Gamma', email: 'new@gamma.example' }, // 0 created
      { organization: 'Acme again', email: 'PAT@ACME.EXAMPLE' }, // 1 skipped (existing email)
      { organization: 'Gamma dup', email: 'New@Gamma.example' }, // 2 skipped (earlier row)
      { organization: 'nomail org', website: 'https://NOMAIL.example' }, // 3 skipped (existing org+website)
      { organization: '', email: 'bad' }, // 4 error
      'not an object', // 5 error
      { organization: 'Delta', website: 'delta.example' }, // 6 created
      { organization: 'delta', website: 'Delta.example' }, // 7 skipped (earlier org+website)
      { organization: 'Delta', website: 'delta.example', email: 'info@delta.example' }, // 8 created (has email)
    ];
    const r = await importLeads(request('POST', { leads: rows }), {}, h.deps);
    expect(r.status).toBe(200);
    expectNoStore(r);
    expect(r.jsonBody).toEqual({
      created: 3,
      skipped: 4,
      errors: [
        { row: 4, errors: { organization: 'required', email: 'invalid' } },
        { row: 5, errors: { form: 'invalid' } },
      ],
    });
    expect(h.leads.rows.size).toBe(5);
  });

  it(`400 when leads is not an array or has more than ${IMPORT_MAX_ROWS} rows; no table call`, async () => {
    const h = harness();
    for (const body of [{}, { leads: 'x' }, [], null]) {
      expect(await importLeads(request('POST', body), {}, h.deps)).toMatchObject({
        status: 400,
        jsonBody: { errors: { leads: 'invalid' } },
      });
    }
    const max = Array.from({ length: IMPORT_MAX_ROWS }, (_, i) => ({ organization: `Org ${i}` }));
    const over = await importLeads(request('POST', { leads: [...max, { organization: 'one more' }] }), {}, h.deps);
    expect(over).toMatchObject({ status: 400, jsonBody: { errors: { leads: 'too_long' } } });
    expect(h.calls()).toBe(0);
    const atMax = await importLeads(request('POST', { leads: max }), {}, h.deps);
    expect(atMax).toMatchObject({ status: 200, jsonBody: { created: IMPORT_MAX_ROWS, skipped: 0, errors: [] } });
  });
});

describe('storage failures and configuration', () => {
  it('a failed import batch stores nothing, returns 500 and logs op + status only', async () => {
    const h = harness();
    h.leads.submitTransaction = () => {
      return Promise.reject(Object.assign(new Error('boom'), { statusCode: 503 }));
    };
    const r = await importLeads(request('POST', { leads: [{ organization: 'Acme' }] }), {}, h.deps);
    expect(r).toEqual({
      status: 500,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      jsonBody: { error: 'Storage error' },
    });
    expect(h.leads.rows.size).toBe(0);
    expect(h.log.calls).toEqual([['outreach: storage error', 'importLeads', 503]]);
  });

  it('a throwing table returns 500 Storage error with no-store; the log holds op + status only', async () => {
    const h = harness();
    const lead = await created(h);
    h.leads.failWith = Object.assign(new Error(`boom ${acme.email} ${acme.contactName}`), { statusCode: 503, details: acme });
    const results = [
      ['listLeads', await listLeads(request('GET'), {}, h.deps)],
      ['createLead', await createLead(request('POST', acme), {}, h.deps)],
      ['getLead', await updateLead(request('PUT', acme), { id: lead.id }, h.deps)],
      ['getLead', await deleteLead(request('DELETE'), { id: lead.id }, h.deps)],
      ['listLeads', await importLeads(request('POST', { leads: [acme] }), {}, h.deps)],
    ] as const;
    for (const [, r] of results) {
      expect(r).toEqual({
        status: 500,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
        jsonBody: { error: 'Storage error' },
      });
    }
    expect(h.log.calls).toEqual(results.map(([op]) => ['outreach: storage error', op, 503]));
    const logged = JSON.stringify(h.log.calls);
    for (const v of ['Acme', 'acme', 'Pat', 'secret-note-text', 'Israel', 'boom']) expect(logged).not.toContain(v);
  });

  it('a non-404 error on get is a storage error, not a missing lead', async () => {
    const h = harness();
    const lead = await created(h);
    h.leads.failWith = Object.assign(new Error('forbidden'), { statusCode: 403 });
    const r = await listActivities(request('GET'), { id: lead.id }, h.deps);
    expect(r).toMatchObject({ status: 500, jsonBody: { error: 'Storage error' } });
  });

  it('a throwing activities table during add returns 500', async () => {
    const h = harness();
    const lead = await created(h);
    h.activities.failWith = Object.assign(new Error('reset'), { code: 'ECONNRESET' });
    const r = await createActivity(request('POST', { kind: 'email', date: '2026-12-01' }), { id: lead.id }, h.deps);
    expect(r).toMatchObject({ status: 500, headers: NO_STORE, jsonBody: { error: 'Storage error' } });
    expect(h.log.calls).toEqual([['outreach: storage error', 'addActivity', 'ECONNRESET']]);
  });

  it('500 Storage not configured when no store is available (after the admin check)', async () => {
    const h = harness({ configured: false });
    const r = await listLeads(request('GET'), {}, h.deps);
    expect(r).toMatchObject({ status: 500, headers: NO_STORE, jsonBody: { error: 'Storage not configured' } });
    expect((await listLeads(request('GET', undefined, { 'x-ms-client-principal': '' }), {}, h.deps)).status).toBe(401);
  });
});

describe('routers', () => {
  it('dispatch on method and answer 405 (after the admin check) for others', async () => {
    const h = harness();
    const lead = await created(h);
    expect((await handleLeads(request('GET'), {}, h.deps)).status).toBe(200);
    expect((await handleLeads(request('POST', { organization: 'Router Org' }), {}, h.deps)).status).toBe(201);
    expect((await handleLead(request('PUT', acme), { id: lead.id }, h.deps)).status).toBe(200);
    expect((await handleActivities(request('POST', { kind: 'note', date: '2026-12-01' }), { id: lead.id }, h.deps)).status).toBe(201);
    expect((await handleActivities(request('GET'), { id: lead.id }, h.deps)).status).toBe(200);
    expect((await handleImport(request('POST', { leads: [] }), {}, h.deps)).status).toBe(200);
    expect((await handleLead(request('delete'), { id: lead.id }, h.deps)).status).toBe(204);
    const bad = await handleImport(request('GET'), {}, h.deps);
    expect(bad).toMatchObject({ status: 405, headers: NO_STORE });
    expect((await handleLeads(request('DELETE', undefined, { 'x-ms-client-principal': '' }), {}, h.deps)).status).toBe(401);
  });
});

describe('store entity mapping', () => {
  it('copies only known fields in both directions', async () => {
    const h = harness();
    const lead = await created(h);
    await h.store.saveLead({ ...lead, extra: 'x', partitionKey: 'evil' } as unknown as Lead);
    const stored = h.leads.rows.get(`${LEAD_PK}\u0000${lead.id}`)!;
    expect(Object.keys(stored).sort()).toEqual(
      [
        'partitionKey',
        'rowKey',
        'organization',
        'type',
        'contactName',
        'email',
        'website',
        'country',
        'status',
        'notes',
        'lastContactedAt',
        'nextFollowUpAt',
        'source',
        'createdAt',
        'updatedAt',
      ].sort(),
    );
    expect(stored.partitionKey).toBe('lead');

    const raw: Entity = { ...stored, etag: 'W/"1"', timestamp: '2026-01-01T00:00:00Z', 'odata.metadata': 'x', status: 'bogus', type: 7 };
    const mapped = entityToLead(raw);
    expect(Object.keys(mapped).sort()).toEqual([...Object.keys(lead)].sort());
    expect(mapped).toMatchObject({ id: lead.id, status: 'new', type: 'business' });
  });
});

describe('request body shape (pinned)', () => {
  it('answers a non-object JSON body with 400, an unparseable one with the Invalid JSON 400', async () => {
    const h = harness();
    const arr = await createLead(request('POST', '[]'), {}, h.deps);
    const nul = await createLead(request('POST', 'null'), {}, h.deps);
    const bad = await createLead(request('POST', '{nope'), {}, h.deps);
    expect(arr).toMatchObject({ status: 400, jsonBody: { errors: { form: 'invalid' } } });
    expect(nul).toMatchObject({ status: 400, jsonBody: { errors: { form: 'invalid' } } });
    expect(bad).toMatchObject({ status: 400, jsonBody: { error: 'Invalid JSON' } });
  });
});
