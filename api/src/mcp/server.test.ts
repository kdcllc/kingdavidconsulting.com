// Unit tests for the lead connector's MCP server over in-memory stores (no Azure, no network).
import { describe, expect, it } from 'vitest';
import type { Activity, ActivityInput, Lead, LeadInput } from '../shared/outreach.js';
import type { OutreachStore } from '../lib/outreach/store.js';
import { createAuthStore, type AuthTableLike } from '../lib/oauth/store.js';
import { BLOG_TOOLS } from './blogTools.js';
import { DEFAULT_PROTOCOL_VERSION, handleMcp, protectedResourceMetadata, TOOLS, type McpDeps, type McpRes } from './server.js';

const RESOURCE = 'https://func-mcp.example.test/mcp';
const META = 'https://func-mcp.example.test/.well-known/oauth-protected-resource/mcp';
const TOKEN = 'good-token-0123456789abcdefghijklmnopqrstuvwxyz';
const NOW = Date.parse('2026-12-13T12:00:00Z');

function authTable(): AuthTableLike {
  const rows = new Map<string, Record<string, unknown>>();
  const notFound = () => Object.assign(new Error('not found'), { statusCode: 404 });
  return {
    getEntity(pk, rk) {
      const e = rows.get(`${pk}|${rk}`);
      if (!e) return Promise.reject(notFound());
      return Promise.resolve({ ...e });
    },
    upsertEntity(e) {
      rows.set(`${String(e.partitionKey)}|${String(e.rowKey)}`, { ...e });
      return Promise.resolve();
    },
    deleteEntity(pk, rk) {
      if (!rows.delete(`${pk}|${rk}`)) return Promise.reject(notFound());
      return Promise.resolve();
    },
  };
}

function leadStore() {
  const leads = new Map<string, Lead>();
  const acts = new Map<string, Activity[]>();
  let seq = 0;
  const id = () => `00000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`;
  const store: OutreachStore = {
    listLeads() {
      return Promise.resolve([...leads.values()]);
    },
    getLead(leadId) {
      return Promise.resolve(leads.get(leadId) ?? null);
    },
    createLead(input: LeadInput, now) {
      const lead: Lead = { ...input, id: id(), createdAt: now, updatedAt: now };
      leads.set(lead.id, lead);
      return Promise.resolve(lead);
    },
    async createLeads(inputs, now) {
      return Promise.all(inputs.map((input) => store.createLead(input, now)));
    },
    saveLead(lead) {
      leads.set(lead.id, { ...lead });
      return Promise.resolve();
    },
    deleteLead(leadId) {
      leads.delete(leadId);
      return Promise.resolve();
    },
    listActivities(leadId) {
      return Promise.resolve([...(acts.get(leadId) ?? [])]);
    },
    addActivity(leadId, input: ActivityInput, now) {
      const a: Activity = { ...input, id: id(), leadId, createdAt: now };
      acts.set(leadId, [...(acts.get(leadId) ?? []), a]);
      return Promise.resolve(a);
    },
  };
  return { store, leads, acts };
}

async function harness(grant: { resource?: string; expiresAt?: number } = {}) {
  const auth = createAuthStore(authTable());
  await auth.put('access', TOKEN, {
    userId: 'admin-1',
    clientId: 'kdc-0123456789abcdef0123456789abcdef',
    redirectUri: 'https://claude.ai/api/mcp/auth_callback',
    resource: grant.resource ?? RESOURCE,
    scope: 'leads',
    expiresAt: grant.expiresAt ?? NOW + 60_000,
  });
  const leads = leadStore();
  const logs: unknown[][] = [];
  const deps: McpDeps = {
    resource: RESOURCE,
    resourceMetadataUrl: META,
    getAuth: () => Promise.resolve(auth),
    getStore: () => Promise.resolve(leads.store),
    getBlog: () => Promise.resolve(null),
    now: () => NOW,
    log: (...a) => logs.push(a),
  };
  return { deps, leads, logs };
}

const call = (deps: McpDeps, body: unknown, token: string | null = TOKEN, method = 'POST'): Promise<McpRes> =>
  handleMcp(
    {
      method,
      headers: token ? { authorization: `Bearer ${token}`, 'content-type': 'application/json' } : { 'content-type': 'application/json' },
      text: typeof body === 'string' ? body : JSON.stringify(body),
    },
    deps,
  );

let rpcId = 0;
const rpc = (method: string, params?: unknown) => ({ jsonrpc: '2.0', id: ++rpcId, method, ...(params === undefined ? {} : { params }) });

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

async function tool(deps: McpDeps, name: string, args: Record<string, unknown>) {
  const r = await call(deps, rpc('tools/call', { name, arguments: args }));
  expect(r.status).toBe(200);
  const result = (r.jsonBody as { result: { content: { text: string }[]; isError?: boolean } }).result;
  return { isError: result.isError === true, text: result.content[0]?.text ?? '', data: parseJson(result.content[0]?.text ?? '') };
}

describe('auth', () => {
  it('answers 401 with where to find the authorization server when the token is missing', async () => {
    const { deps } = await harness();
    const r = await call(deps, rpc('initialize'), null);
    expect(r.status).toBe(401);
    expect(r.headers?.['WWW-Authenticate']).toBe(`Bearer resource_metadata="${META}"`);
  });

  it('answers 401 invalid_token for an unknown, expired or other-resource token', async () => {
    for (const grant of [{}, { expiresAt: NOW - 1 }, { resource: 'https://other.example.test/mcp' }]) {
      const { deps } = await harness(grant);
      const token = Object.keys(grant).length ? TOKEN : 'unknown-token';
      const r = await call(deps, rpc('initialize'), token);
      expect(r.status).toBe(401);
      expect(r.headers?.['WWW-Authenticate']).toContain('error="invalid_token"');
    }
  });

  it('answers 405 to GET and DELETE', async () => {
    const { deps } = await harness();
    expect((await call(deps, '', TOKEN, 'GET')).status).toBe(405);
    expect((await call(deps, '', TOKEN, 'DELETE')).status).toBe(405);
  });

  it('points protected resource metadata at the site', () => {
    expect(protectedResourceMetadata(RESOURCE, 'https://kingdavidconsulting.com')).toMatchObject({
      resource: RESOURCE,
      resource_name: 'King David Consulting LLC leads and blog',
      scopes_supported: ['leads'],
      authorization_servers: ['https://kingdavidconsulting.com'],
    });
  });
});

describe('protocol', () => {
  it('initializes with the asked version when supported, else the default', async () => {
    const { deps } = await harness();
    const a = await call(
      deps,
      rpc('initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 't', version: '1' } }),
    );
    expect(a.jsonBody).toMatchObject({ result: { protocolVersion: '2025-03-26', capabilities: { tools: {} } } });
    const b = await call(deps, rpc('initialize', { protocolVersion: '1999-01-01' }));
    expect(b.jsonBody).toMatchObject({ result: { protocolVersion: DEFAULT_PROTOCOL_VERSION } });
  });

  it('accepts notifications with 202, answers ping, and rejects unknown methods and bad JSON', async () => {
    const { deps } = await harness();
    expect((await call(deps, { jsonrpc: '2.0', method: 'notifications/initialized' })).status).toBe(202);
    expect((await call(deps, rpc('ping'))).jsonBody).toMatchObject({ result: {} });
    expect((await call(deps, rpc('resources/list'))).jsonBody).toMatchObject({ error: { code: -32601 } });
    const bad = await call(deps, '{not json');
    expect(bad.status).toBe(400);
    expect(bad.jsonBody).toMatchObject({ error: { code: -32700 } });
  });

  it('lists the lead and blog tools, none of which sends or deletes', async () => {
    const { deps } = await harness();
    const r = await call(deps, rpc('tools/list'));
    const names = (r.jsonBody as { result: { tools: { name: string }[] } }).result.tools.map((t) => t.name);
    expect(names).toEqual([
      'find_leads',
      'get_lead',
      'add_leads',
      'add_note',
      'list_posts',
      'get_post',
      'draft_post',
      'add_post_image',
      'publish_post',
    ]);
    expect([...TOOLS, ...BLOG_TOOLS].every((t) => !/send|delete|remove/i.test(t.name))).toBe(true);
  });

  it('names the server for leads and blog, keeping its id', async () => {
    const { deps } = await harness();
    expect((await call(deps, rpc('initialize'))).jsonBody).toMatchObject({
      result: { serverInfo: { name: 'kdc-outreach-leads', title: 'King David Consulting LLC leads and blog' } },
    });
  });

  it('runs blog tools without opening the leads store, and logs only the tool and status when they fail', async () => {
    const { deps, logs } = await harness();
    deps.getStore = () => Promise.reject(new Error('must not be opened'));
    const off = await tool(deps, 'list_posts', {});
    expect(off).toMatchObject({ isError: true, text: 'Blog publishing is not set up on this connector.' });
    deps.getBlog = () => Promise.reject(Object.assign(new Error('secret detail'), { statusCode: 401 }));
    const failed = await tool(deps, 'list_posts', {});
    expect(failed).toMatchObject({ isError: true, text: 'The blog connector could not finish this. Try again in a moment.' });
    expect(logs).toEqual([['mcp: list_posts failed', 401]]);
  });

  it('answers an unknown tool with invalid params', async () => {
    const { deps } = await harness();
    expect((await call(deps, rpc('tools/call', { name: 'send_email', arguments: {} }))).jsonBody).toMatchObject({
      error: { code: -32602 },
    });
  });
});

describe('tools', () => {
  it('add_leads creates valid rows with source Claude, skips duplicates and reports bad rows', async () => {
    const { deps, leads } = await harness();
    const r = await tool(deps, 'add_leads', {
      leads: [
        { organization: 'Beth Shalom', email: 'Info@BethShalom.example', type: 'ministry', country: 'Israel' },
        { organization: 'Dup', email: 'info@bethshalom.example' },
        { email: 'no-org@example.test' },
        { organization: 'Acme', website: 'acme.example', source: 'Conference' },
      ],
    });
    expect(r.isError).toBe(false);
    expect(r.data).toMatchObject({ created: 2, skipped: 1, errors: [{ row: 2, errors: { organization: 'required' } }] });
    const stored = [...leads.leads.values()];
    expect(stored.map((l) => l.source).sort()).toEqual(['Claude', 'Conference']);
    expect(stored.every((l) => l.createdAt === new Date(NOW).toISOString())).toBe(true);

    const again = await tool(deps, 'add_leads', { leads: [{ organization: 'Beth Shalom', email: 'info@bethshalom.example' }] });
    expect(again.data).toMatchObject({ created: 0, skipped: 1 });
    expect((await tool(deps, 'add_leads', { leads: Array.from({ length: 51 }, () => ({ organization: 'x' })) })).isError).toBe(true);
  });

  it('add_leads answers a failed batch write with a tool error and logs only the status', async () => {
    const { deps, leads, logs } = await harness();
    leads.store.createLeads = () => {
      return Promise.reject(Object.assign(new Error('secret detail'), { statusCode: 503 }));
    };
    const r = await tool(deps, 'add_leads', { leads: [{ organization: 'Beth Shalom' }, { organization: 'Acme' }] });
    expect(r.isError).toBe(true);
    expect(r.text).toBe('The leads store could not finish this. Try again in a moment.');
    expect(logs).toEqual([['mcp: add_leads failed', 503]]);
  });

  it('find_leads matches every word across fields, filters by status, and caps the limit', async () => {
    const { deps } = await harness();
    await tool(deps, 'add_leads', {
      leads: [
        { organization: 'Beth Shalom', country: 'Israel', notes: 'Messianic congregation' },
        { organization: 'Shalom Bakery', country: 'USA', status: 'contacted' },
        { organization: 'Other', country: 'Israel' },
      ],
    });
    const both = await tool(deps, 'find_leads', { query: 'shalom' });
    expect((both.data as { total: number }).total).toBe(2);
    const one = await tool(deps, 'find_leads', { query: 'Messianic israel' });
    expect((one.data as { leads: { organization: string }[] }).leads.map((l) => l.organization)).toEqual(['Beth Shalom']);
    const contacted = await tool(deps, 'find_leads', { status: 'contacted' });
    expect((contacted.data as { total: number }).total).toBe(1);
    const limited = await tool(deps, 'find_leads', { limit: 1 });
    expect((limited.data as { leads: unknown[]; total: number }).leads).toHaveLength(1);
    expect((await tool(deps, 'find_leads', { status: 'bogus' })).isError).toBe(true);
  });

  it('add_note adds a note without changing the lead, and get_lead shows it', async () => {
    const { deps, leads } = await harness();
    const created = await tool(deps, 'add_leads', { leads: [{ organization: 'Beth Shalom' }] });
    const id = (created.data as { leads: { id: string }[] }).leads[0]?.id ?? '';
    const before = { ...leads.leads.get(id) };
    const note = await tool(deps, 'add_note', { leadId: id, summary: 'Found via their conference page' });
    expect(note.data).toMatchObject({ added: { leadId: id, date: '2026-12-13' } });
    expect(leads.leads.get(id)).toEqual(before);
    const got = await tool(deps, 'get_lead', { leadId: id });
    expect(got.data).toMatchObject({
      lead: { id },
      activities: [{ kind: 'note', summary: 'Found via their conference page' }],
      totalActivities: 1,
    });

    expect((await tool(deps, 'add_note', { leadId: '00000000-0000-4000-8000-999999999999', summary: 'x' })).isError).toBe(true);
    expect((await tool(deps, 'add_note', { leadId: id, summary: '   ' })).isError).toBe(true);
    expect((await tool(deps, 'add_note', { leadId: id, summary: 'x', date: '13/12/2026' })).isError).toBe(true);
    expect((await tool(deps, 'get_lead', { leadId: 'not-an-id' })).isError).toBe(true);
  });

  it('turns a storage failure into a tool error and logs only the tool and status', async () => {
    const { deps, logs } = await harness();
    deps.getStore = () => {
      return Promise.reject(Object.assign(new Error('secret detail'), { statusCode: 503 }));
    };
    const r = await tool(deps, 'find_leads', { query: 'x' });
    expect(r.isError).toBe(true);
    expect(logs).toEqual([['mcp: find_leads failed', 503]]);
  });
});

describe('JSON-RPC body shape (pinned)', () => {
  it('answers a non-object message with -32600 and unparseable text with -32700', async () => {
    const { deps } = await harness();
    const scalar = await call(deps, '7');
    expect(scalar.status).toBe(200);
    expect(scalar.jsonBody).toMatchObject({ error: { code: -32600 } });
    const empty = await call(deps, '[]');
    expect(empty.status).toBe(400);
    expect(empty.jsonBody).toMatchObject({ error: { code: -32600 } });
    const v1 = await call(deps, { jsonrpc: '1.0', id: 1, method: 'ping' });
    expect(v1.status).toBe(200);
    expect(v1.jsonBody).toMatchObject({ error: { code: -32600 } });
    const bad = await call(deps, '{nope');
    expect(bad.status).toBe(400);
    expect(bad.jsonBody).toMatchObject({ error: { code: -32700 } });
  });
});
