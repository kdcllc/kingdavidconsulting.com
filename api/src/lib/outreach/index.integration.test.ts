// Wiring test for the outreach registrations in api/src/index.ts: real handlers + mocked Azure SDKs.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OUTREACH_FUNCTION_ROUTES } from '../../shared/outreach.js';
import { WAITLIST_FUNCTION_ROUTES } from '../../shared/waitlist.js';

type Res = { status: number; headers?: Record<string, string>; jsonBody?: unknown };
type Handler = (req: unknown, ctx: unknown) => Promise<Res>;
type Registration = { methods: string[]; authLevel: string; route: string; handler: Handler };

const ADMIN = Buffer.from(JSON.stringify({ identityProvider: 'aad', userDetails: 'owner', userRoles: ['admin'] })).toString('base64');

let registrations: Map<string, Registration>;
let tablesCreated: string[];
let batchError: Error | undefined;
let log: ReturnType<typeof vi.fn>;

async function load(): Promise<void> {
  vi.resetModules();
  registrations = new Map();
  tablesCreated = [];
  batchError = undefined;
  const rows = new Map<string, Record<string, unknown>>();
  vi.doMock('@azure/functions', () => ({
    app: { http: (name: string, opts: Registration) => void registrations.set(name, opts) },
  }));
  vi.doMock('@azure/communication-email', () => ({ EmailClient: class {} }));
  vi.doMock('@azure/data-tables', () => ({
    TableClient: {
      fromConnectionString: (_cs: string, table: string) => ({
        createTable() {
          tablesCreated.push(table);
          return Promise.resolve();
        },
        getEntity(pk: string, rk: string) {
          const e = rows.get(`${table}|${pk}|${rk}`);
          if (!e) return Promise.reject(Object.assign(new Error('nf'), { statusCode: 404 }));
          return Promise.resolve({ ...e });
        },
        createEntity(e: Record<string, unknown> & { partitionKey: string; rowKey: string }) {
          rows.set(`${table}|${e.partitionKey}|${e.rowKey}`, { ...e });
          return Promise.resolve();
        },
        upsertEntity(e: Record<string, unknown> & { partitionKey: string; rowKey: string }) {
          rows.set(`${table}|${e.partitionKey}|${e.rowKey}`, { ...e });
          return Promise.resolve();
        },
        deleteEntity(pk: string, rk: string) {
          rows.delete(`${table}|${pk}|${rk}`);
          return Promise.resolve();
        },
        submitTransaction(actions: [string, Record<string, unknown>][]) {
          if (batchError) return Promise.reject(batchError);
          if (actions.length === 0 || actions.length > 100) return Promise.reject(new Error('invalid batch size'));
          if (new Set(actions.map(([, e]) => e.partitionKey)).size !== 1) return Promise.reject(new Error('mixed partitions'));
          for (const [kind, e] of actions) {
            const key = `${table}|${String(e.partitionKey)}|${String(e.rowKey)}`;
            if (kind === 'delete') rows.delete(key);
            else rows.set(key, { ...e });
          }
          return Promise.resolve();
        },
        async *listEntities({ queryOptions: { filter } }: { queryOptions: { filter: string } }) {
          await Promise.resolve();
          const pk = /PartitionKey eq '([^']*)'/.exec(filter)?.[1];
          if (pk === undefined) return; // range queries (retention) find nothing here
          for (const [k, e] of rows) if (k.startsWith(`${table}|${pk}|`)) yield { ...e };
        },
      }),
    },
  }));
  await import('../../index.js');
}

const request = (method: string, opts: { body?: unknown; params?: Record<string, string>; principal?: string } = {}) => ({
  method,
  params: opts.params ?? {},
  headers: new Headers({
    'content-type': 'application/json',
    ...(opts.principal === '' ? {} : { 'x-ms-client-principal': opts.principal ?? ADMIN }),
  }),
  text: () => Promise.resolve(opts.body === undefined ? '' : JSON.stringify(opts.body)),
});

const call = (name: string, req: unknown) => registrations.get(name)!.handler(req, { log });

const OUTREACH_ENV = {
  OUTREACH_MAIL_FROM: 'sender@example.test',
  OUTREACH_SENDER_NAME: 'Test Sender',
  OUTREACH_REPLY_TO: 'replies@example.test',
  OUTREACH_POSTAL_ADDRESS: '1 Test Street',
  UNSUBSCRIBE_SECRET: 'wiring-secret',
};

beforeEach(async () => {
  log = vi.fn();
  for (const k of ['ACS_CONNECTION_STRING', 'MAIL_FROM', 'CONTACT_TO', 'IP_HASH_SALT', 'CHALLENGE_SECRET']) delete process.env[k];
  process.env.STORAGE_CONNECTION_STRING = 'UseDevelopmentStorage=true';
  await load();
});

afterEach(() => {
  vi.doUnmock('@azure/functions');
  vi.doUnmock('@azure/communication-email');
  vi.doUnmock('@azure/data-tables');
  delete process.env.STORAGE_CONNECTION_STRING;
  delete process.env.ACS_CONNECTION_STRING;
  for (const k of Object.keys(OUTREACH_ENV)) delete process.env[k];
  delete process.env.MCP_RESOURCE_URL;
});

describe('outreach function wiring', () => {
  it('imports nothing and returns 500 when the lead batch fails', async () => {
    batchError = Object.assign(new Error('boom'), { statusCode: 503 });
    const res = await call('outreach-import', request('POST', { body: { leads: [{ organization: 'Acme' }] } }));
    expect(res).toMatchObject({ status: 500, headers: { 'Cache-Control': 'no-store' }, jsonBody: { error: 'Storage error' } });
    expect(await call('outreach-leads', request('GET'))).toMatchObject({ status: 200, jsonBody: { leads: [] } });
  });

  it('registers one anonymous function per contract route with its methods; contact and challenge are unchanged', () => {
    expect([...registrations.keys()]).toEqual([
      'contact',
      'challenge',
      'waitlist',
      'outreach-leads',
      'outreach-lead',
      'outreach-activities',
      'outreach-import',
      'outreach-emailPreview',
      'outreach-email',
      'outreach-waitlist-list',
      'outreach-waitlist-entry',
      'outreach-waitlist-promote',
      'unsubscribe',
      'oauth-register',
      'oauth-authorize',
      'oauth-token',
      'hit',
      'analytics-report',
    ]);
    const r = (n: string) => ({
      methods: registrations.get(n)!.methods,
      authLevel: registrations.get(n)!.authLevel,
      route: registrations.get(n)!.route,
    });
    expect(r('outreach-leads')).toEqual({ methods: ['GET', 'POST'], authLevel: 'anonymous', route: OUTREACH_FUNCTION_ROUTES.leads });
    expect(r('outreach-lead')).toEqual({ methods: ['PUT', 'DELETE'], authLevel: 'anonymous', route: OUTREACH_FUNCTION_ROUTES.lead });
    expect(r('outreach-activities')).toEqual({
      methods: ['GET', 'POST'],
      authLevel: 'anonymous',
      route: OUTREACH_FUNCTION_ROUTES.activities,
    });
    expect(r('outreach-import')).toEqual({ methods: ['POST'], authLevel: 'anonymous', route: OUTREACH_FUNCTION_ROUTES.import });
    expect(r('outreach-emailPreview')).toEqual({ methods: ['POST'], authLevel: 'anonymous', route: OUTREACH_FUNCTION_ROUTES.emailPreview });
    expect(r('outreach-email')).toEqual({ methods: ['POST'], authLevel: 'anonymous', route: OUTREACH_FUNCTION_ROUTES.email });
    expect(r('outreach-waitlist-entry')).toEqual({
      methods: ['PATCH', 'DELETE'],
      authLevel: 'anonymous',
      route: WAITLIST_FUNCTION_ROUTES.entry,
    });
    expect(r('unsubscribe')).toEqual({ methods: ['GET', 'POST'], authLevel: 'anonymous', route: 'unsubscribe' });
    expect(r('oauth-register')).toEqual({ methods: ['POST'], authLevel: 'anonymous', route: 'oauth/register' });
    expect(r('oauth-authorize')).toEqual({ methods: ['GET', 'POST'], authLevel: 'anonymous', route: 'oauth/authorize' });
    expect(r('oauth-token')).toEqual({ methods: ['POST'], authLevel: 'anonymous', route: 'oauth/token' });
    expect(r('contact')).toEqual({ methods: ['POST'], authLevel: 'anonymous', route: 'contact' });
    expect(r('challenge')).toEqual({ methods: ['GET'], authLevel: 'anonymous', route: 'challenge' });
    expect(r('hit')).toEqual({ methods: ['POST'], authLevel: 'anonymous', route: 'hit' });
    expect(r('analytics-report')).toEqual({ methods: ['GET'], authLevel: 'anonymous', route: 'outreach/analytics/report' });
    for (const route of Object.values(OUTREACH_FUNCTION_ROUTES)) expect(route.startsWith('admin')).toBe(false);
  });

  it('works with only STORAGE_CONNECTION_STRING set, creates both tables lazily, and passes params.id through', async () => {
    const anon = await call('outreach-leads', request('GET', { principal: '' }));
    expect(anon.status).toBe(401);
    expect(tablesCreated).toEqual([]);

    const created = await call('outreach-leads', request('POST', { body: { organization: 'Wiring Org', email: 'w@example.test' } }));
    expect(created.status).toBe(201);
    expect(created.headers).toMatchObject({ 'Cache-Control': 'no-store' });
    expect(tablesCreated).toEqual(['outreachleads', 'outreachactivities']);
    const id = (created.jsonBody as { lead: { id: string } }).lead.id;

    const act = await call('outreach-activities', request('POST', { params: { id }, body: { kind: 'call', date: '2026-12-01' } }));
    expect(act.status).toBe(201);
    expect((act.jsonBody as { lead: { status: string } }).lead.status).toBe('contacted');
    const list = await call('outreach-activities', request('GET', { params: { id } }));
    expect((list.jsonBody as { activities: unknown[] }).activities).toHaveLength(1);

    expect((await call('outreach-lead', request('DELETE', { params: { id } }))).status).toBe(204);
    expect((await call('outreach-lead', request('DELETE', { params: { id } }))).status).toBe(404);
    expect(tablesCreated).toEqual(['outreachleads', 'outreachactivities']); // cached after the first use
  });

  it('returns 500 Storage not configured when STORAGE_CONNECTION_STRING is missing', async () => {
    delete process.env.STORAGE_CONNECTION_STRING;
    const res = await call('outreach-leads', request('GET'));
    expect(res).toMatchObject({ status: 500, headers: { 'Cache-Control': 'no-store' }, jsonBody: { error: 'Storage not configured' } });
    expect(log.mock.calls.some((c) => String(c[0]).includes('STORAGE_CONNECTION_STRING'))).toBe(true);
  });

  it('answers 413 for an oversized body', async () => {
    const res = await call('outreach-import', request('POST', { body: { leads: [{ organization: 'x'.repeat(40 * 1024) }] } }));
    expect(res).toMatchObject({ status: 413, headers: { 'Cache-Control': 'no-store' } });
  });
});

describe('proposal email wiring', () => {
  const draft = { subject: 'Hello', body: 'Hi there', proposalUrl: '' };

  async function seedLead(): Promise<string> {
    const created = await call('outreach-leads', request('POST', { body: { organization: 'Wiring Org', email: 'w@example.test' } }));
    return (created.jsonBody as { lead: { id: string } }).lead.id;
  }

  it('answers 503 email_not_configured while the outreach settings are missing', async () => {
    const id = await seedLead();
    const res = await call('outreach-emailPreview', request('POST', { params: { id }, body: draft }));
    expect(res).toMatchObject({ status: 503, headers: { 'Cache-Control': 'no-store' }, jsonBody: { error: 'email_not_configured' } });
  });

  it('previews with the settings and ACS connection string present', async () => {
    Object.assign(process.env, OUTREACH_ENV, { ACS_CONNECTION_STRING: 'endpoint=https://example.test/;accesskey=x' });
    const id = await seedLead();
    const res = await call('outreach-emailPreview', request('POST', { params: { id }, body: draft }));
    expect(res.status).toBe(200);
    expect((res.jsonBody as { preview: { to: string; from: string } }).preview).toMatchObject({
      to: 'w@example.test',
      from: 'Test Sender <sender@example.test>',
    });
  });

  it('serves the unsubscribe page anonymously, and 503 without its secret', async () => {
    const page = (method: string, t: string) => ({
      method,
      query: new URLSearchParams({ t }),
      headers: new Headers(),
      text: () => Promise.resolve(''),
    });
    const off = await call('unsubscribe', page('GET', 'x'));
    expect(off.status).toBe(503);
    process.env.UNSUBSCRIBE_SECRET = OUTREACH_ENV.UNSUBSCRIBE_SECRET;
    const on = (await call('unsubscribe', page('GET', 'x'))) as Res & { body?: string };
    expect(on.status).toBe(200);
    expect(on.headers).toMatchObject({ 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex, nofollow' });
    expect(on.body).toContain('name="t"');
  });

  it('wires the connector sign-in: not set up without MCP_RESOURCE_URL, then sign-in first', async () => {
    const authorize = (principal?: string) => ({
      method: 'GET',
      url:
        'https://internal.example.test/api/oauth/authorize?response_type=code&client_id=kdc-0123456789abcdef0123456789abcdef' +
        '&redirect_uri=https%3A%2F%2Fclaude.ai%2Fapi%2Fmcp%2Fauth_callback&code_challenge=' +
        'c'.repeat(43) +
        '&code_challenge_method=S256',
      params: {},
      query: new URLSearchParams(),
      headers: new Headers(principal ? { 'x-ms-client-principal': principal } : {}),
      text: () => Promise.resolve(''),
    });
    const off = await call('oauth-authorize', authorize(ADMIN));
    expect(off.status).toBe(503);
    process.env.MCP_RESOURCE_URL = 'https://func-mcp.example.test/mcp';
    const anon = await call('oauth-authorize', authorize());
    expect(anon.status).toBe(302);
    expect(anon.headers?.Location).toMatch(/^\/\.auth\/login\/aad\?post_login_redirect_uri=%2Fapi%2Foauth%2Fauthorize%3F/);
    expect(tablesCreated).toEqual([]);
    const consent = await call('oauth-authorize', authorize(ADMIN));
    expect(consent.status).toBe(200);
    expect(tablesCreated).toEqual(['mcpauth']);
  });

  it('creates the analytics tables lazily and reports a recorded hit', async () => {
    expect(tablesCreated).toEqual([]);
    const beacon = {
      method: 'POST',
      headers: new Headers({ origin: 'https://kingdavidconsulting.com', 'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) Firefox/130.0' }),
      text: () => Promise.resolve('{"p":"/"}'),
    };
    expect((await call('hit', beacon)).status).toBe(204);
    expect(tablesCreated).toEqual(['Hits', 'HitsDaily', 'HitSalts', 'ratelimits']);
    const today = new Date().toISOString().slice(0, 10);
    const query = new URLSearchParams({ site: 'main', from: today, to: today });
    const res = await call('analytics-report', { ...request('GET'), query });
    expect(res).toMatchObject({ status: 200, jsonBody: { site: 'main', from: today, to: today, totals: { views: 1, uniques: 1 } } });
    expect(tablesCreated).toHaveLength(4);
  });

  it('never registers the MCP server itself on the site API', () => {
    expect([...registrations.keys()].some((n) => n.startsWith('mcp') || n.includes('protected-resource'))).toBe(false);
  });
});
