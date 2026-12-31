// MCP server for the Claude lead connector (Streamable HTTP, stateless, JSON responses only).
// SDK-free: (req, deps) => response. Runs on its own Function App (see infra/mcp-connector.bicep).
//
//   POST /mcp   JSON-RPC: initialize, ping, tools/list, tools/call; notifications → 202
//   GET/DELETE  405 (no server-sent stream, no sessions)
//
// Every request needs a Bearer access token issued by the site's /api/oauth/token for this
// server's URL. Lead tools: find_leads, get_lead, add_leads, add_note. Blog tools (blogTools.ts): list_posts,
// get_post, draft_post, add_post_image, publish_post. Nothing sends email, and nothing deletes.
// Logs carry only operation names and status codes: never tokens or lead data.
import { IMPORT_MAX_ROWS, LEAD_STATUSES, LEAD_TYPES, isIsoDate, validateActivity, type Activity, type Lead } from '../shared/outreach.js';
import { safeParse } from 'valibot';
import { rpcBodySchema, rpcMessageSchema, type RpcBody } from '../shared/schemas.js';
import { importLeadRows } from '../lib/outreach/leadImport.js';
import type { OutreachStore } from '../lib/outreach/store.js';
import type { AuthStore } from '../lib/oauth/store.js';
import { BLOG_TOOLS, callBlogTool, type BlogDeps } from './blogTools.js';

export const MCP_SOURCE = 'Claude';
export const SUPPORTED_PROTOCOL_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'] as const;
export const DEFAULT_PROTOCOL_VERSION = '2025-06-18';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FIND_DEFAULT_LIMIT = 20;
const FIND_MAX_LIMIT = 50;
const NOTES_PREVIEW = 300;
const ACTIVITY_PREVIEW = 20;

export interface McpReq {
  method: string;
  headers: Record<string, string>;
  text?: string;
  tooLarge?: boolean;
}

export interface McpRes {
  status: number;
  headers?: Record<string, string>;
  jsonBody?: unknown;
}

export interface McpDeps {
  /** This server's own URL, e.g. https://func-mcp-xyz.azurewebsites.net/mcp. Tokens must be for it. */
  resource: string;
  /** Where clients find the protected resource metadata (RFC 9728). */
  resourceMetadataUrl: string;
  getAuth(): Promise<AuthStore | null>;
  getStore(): Promise<OutreachStore | null>;
  /** `null` when blog publishing is not set up. */
  getBlog(): Promise<BlogDeps | null>;
  now(): number;
  log(...a: unknown[]): void;
}

/** RFC 9728 protected resource metadata: points clients at the site's authorization server. */
export function protectedResourceMetadata(resource: string, issuer: string) {
  return {
    resource,
    authorization_servers: [issuer],
    bearer_methods_supported: ['header'],
    scopes_supported: ['leads'],
    resource_name: 'King David Consulting LLC leads and blog',
  };
}

// ---------------------------------------------------------------------------
// Tools
// ---------------------------------------------------------------------------

const leadProperties = {
  organization: { type: 'string', description: 'Organization name (required)' },
  type: { type: 'string', enum: [...LEAD_TYPES] },
  contactName: { type: 'string' },
  email: { type: 'string' },
  website: { type: 'string', description: 'https:// URL or a bare domain' },
  country: { type: 'string' },
  status: { type: 'string', enum: [...LEAD_STATUSES], description: 'Defaults to new' },
  notes: { type: 'string', description: 'Why this lead fits, where it was found' },
  nextFollowUpAt: { type: 'string', description: 'YYYY-MM-DD' },
  source: { type: 'string', description: `Defaults to ${MCP_SOURCE}` },
};

export const TOOLS = [
  {
    name: 'find_leads',
    title: 'Find leads',
    description:
      'Search the outreach leads by organization, contact, email, website, country or notes. Returns up to `limit` leads, most recently updated first. Use it before add_leads to check what is already there.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Words to match (case-insensitive). Empty lists all leads.' },
        status: { type: 'string', enum: [...LEAD_STATUSES] },
        limit: { type: 'integer', minimum: 1, maximum: FIND_MAX_LIMIT, default: FIND_DEFAULT_LIMIT },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'get_lead',
    title: 'Get a lead',
    description: 'One lead with its full notes and its latest activity (emails, calls, meetings, notes).',
    inputSchema: {
      type: 'object',
      properties: { leadId: { type: 'string', description: 'The lead id from find_leads' } },
      required: ['leadId'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'add_leads',
    title: 'Add leads',
    description: `Add up to ${IMPORT_MAX_ROWS} leads to the outreach admin. A lead whose email, or organization and website, is already there is skipped. Rows with errors are reported by index and not added. Nothing is emailed.`,
    inputSchema: {
      type: 'object',
      properties: {
        leads: {
          type: 'array',
          minItems: 1,
          maxItems: IMPORT_MAX_ROWS,
          items: { type: 'object', properties: leadProperties, required: ['organization'] },
        },
      },
      required: ['leads'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: 'add_note',
    title: 'Add a note',
    description: 'Add a note to a lead’s activity log. It does not change the lead or count as contact.',
    inputSchema: {
      type: 'object',
      properties: {
        leadId: { type: 'string' },
        summary: { type: 'string', description: 'The note text' },
        date: { type: 'string', description: 'YYYY-MM-DD; defaults to today (UTC)' },
      },
      required: ['leadId', 'summary'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  },
] as const;

type ToolResult = { content: { type: 'text'; text: string }[]; isError?: boolean };

const ok = (value: unknown): ToolResult => ({ content: [{ type: 'text', text: JSON.stringify(value, null, 2) }] });
const toolError = (text: string): ToolResult => ({ content: [{ type: 'text', text }], isError: true });

const brief = (l: Lead) => ({
  id: l.id,
  organization: l.organization,
  type: l.type,
  contactName: l.contactName,
  email: l.email,
  website: l.website,
  country: l.country,
  status: l.status,
  lastContactedAt: l.lastContactedAt,
  nextFollowUpAt: l.nextFollowUpAt,
  notes: l.notes.length > NOTES_PREVIEW ? `${l.notes.slice(0, NOTES_PREVIEW)}…` : l.notes,
});

const byUpdatedDesc = (a: Lead, b: Lead): number =>
  b.updatedAt.localeCompare(a.updatedAt) || b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id);
const byDateDesc = (a: Activity, b: Activity): number =>
  b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id);

const isObj = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);

/** Status code, code or name of a thrown error: safe to log (no message or data). */
const errorStatus = (err: unknown): unknown => {
  const e = err as { statusCode?: unknown; code?: unknown; name?: unknown } | null;
  return e?.statusCode ?? e?.code ?? e?.name ?? 'unknown';
};

async function runTool(name: string, args: Record<string, unknown>, store: OutreachStore, deps: McpDeps): Promise<ToolResult | null> {
  const nowIso = new Date(deps.now()).toISOString();
  switch (name) {
    case 'find_leads': {
      const query = typeof args.query === 'string' ? args.query.trim().toLowerCase().slice(0, 200) : '';
      const status = typeof args.status === 'string' ? args.status : '';
      if (status && !(LEAD_STATUSES as readonly string[]).includes(status)) return toolError(`Unknown status "${status}".`);
      const rawLimit = typeof args.limit === 'number' && Number.isInteger(args.limit) ? args.limit : FIND_DEFAULT_LIMIT;
      const limit = Math.min(Math.max(rawLimit, 1), FIND_MAX_LIMIT);
      const words = query.split(/\s+/).filter(Boolean);
      const matches = (await store.listLeads())
        .filter((l) => !status || l.status === status)
        .filter((l) => {
          const hay = [l.organization, l.contactName, l.email, l.website, l.country, l.notes].join('\n').toLowerCase();
          return words.every((w) => hay.includes(w));
        })
        .sort(byUpdatedDesc);
      return ok({ total: matches.length, leads: matches.slice(0, limit).map(brief) });
    }
    case 'get_lead': {
      const id = typeof args.leadId === 'string' ? args.leadId.trim() : '';
      if (!UUID_RE.test(id)) return toolError('leadId must be a lead id from find_leads.');
      const lead = await store.getLead(id);
      if (!lead) return toolError('No lead has that id.');
      const activities = (await store.listActivities(id)).sort(byDateDesc);
      return ok({
        lead,
        activities: activities.slice(0, ACTIVITY_PREVIEW).map(({ kind, date, summary }) => ({ kind, date, summary })),
        totalActivities: activities.length,
      });
    }
    case 'add_leads': {
      const rows = args.leads;
      if (!Array.isArray(rows) || rows.length === 0) return toolError('leads must be a non-empty array.');
      if (rows.length > IMPORT_MAX_ROWS) return toolError(`Send at most ${IMPORT_MAX_ROWS} leads per call.`);
      const r = await importLeadRows(store, rows, nowIso, { defaultSource: MCP_SOURCE });
      if (r.failure !== undefined) throw r.failure;
      return ok({
        created: r.created,
        skipped: r.skipped,
        errors: r.errors,
        leads: r.leads.map((l) => ({ id: l.id, organization: l.organization, email: l.email })),
      });
    }
    case 'add_note': {
      const id = typeof args.leadId === 'string' ? args.leadId.trim() : '';
      if (!UUID_RE.test(id)) return toolError('leadId must be a lead id from find_leads.');
      const date = typeof args.date === 'string' && args.date ? args.date : nowIso.slice(0, 10);
      if (!isIsoDate(date)) return toolError('date must be YYYY-MM-DD.');
      const v = validateActivity({ kind: 'note', date, summary: args.summary });
      if (!v.ok) return toolError(`The note was not added: ${JSON.stringify(v.errors)}`);
      if (!v.value.summary.trim()) return toolError('summary must not be empty.');
      const lead = await store.getLead(id);
      if (!lead) return toolError('No lead has that id.');
      const activity = await store.addActivity(id, v.value, nowIso);
      return ok({ added: { id: activity.id, leadId: id, date: activity.date } });
    }
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------
// JSON-RPC
// ---------------------------------------------------------------------------

type Id = string | number;
const isId = (v: unknown): v is Id => typeof v === 'string' || typeof v === 'number';
type RpcResponse = { jsonrpc: '2.0'; id: Id | null; result?: unknown; error?: { code: number; message: string } };

const rpcError = (id: Id | null, code: number, msg: string): RpcResponse => ({ jsonrpc: '2.0', id, error: { code, message: msg } });

const JSON_HEADERS = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };

function unauthorized(deps: McpDeps, invalid: boolean): McpRes {
  const params = [`resource_metadata="${deps.resourceMetadataUrl}"`];
  if (invalid) params.push('error="invalid_token"');
  return {
    status: 401,
    headers: { ...JSON_HEADERS, 'WWW-Authenticate': `Bearer ${params.join(', ')}` },
    jsonBody: { error: invalid ? 'invalid_token' : 'unauthorized' },
  };
}

const sameResource = (a: string, b: string): boolean => a.replace(/\/$/, '') === b.replace(/\/$/, '');

async function handleMessage(msg: unknown, store: () => Promise<OutreachStore>, deps: McpDeps): Promise<RpcResponse | null> {
  const parsed = safeParse(rpcMessageSchema, msg);
  if (!parsed.success) return rpcError(null, -32600, 'Invalid Request');
  const { output: m } = parsed;
  const id: unknown = m.id;
  // A notification, or a response to us: nothing to answer.
  if (!isId(id) || typeof m.method !== 'string') return null;
  const params = isObj(m.params) ? m.params : {};
  switch (m.method) {
    case 'initialize': {
      const asked = typeof params.protocolVersion === 'string' ? params.protocolVersion : '';
      const protocolVersion = (SUPPORTED_PROTOCOL_VERSIONS as readonly string[]).includes(asked) ? asked : DEFAULT_PROTOCOL_VERSION;
      return {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion,
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: 'kdc-outreach-leads', title: 'King David Consulting LLC leads and blog', version: '1.0.0' },
          instructions:
            'Outreach leads for King David Consulting LLC. Use find_leads before add_leads to avoid duplicates. These tools never send email or delete leads. Blog tools draft posts as pull requests; publish only when the user asks.',
        },
      };
    }
    case 'ping':
      return { jsonrpc: '2.0', id, result: {} };
    case 'tools/list':
      return { jsonrpc: '2.0', id, result: { tools: [...TOOLS, ...BLOG_TOOLS] } };
    case 'tools/call': {
      const name = typeof params.name === 'string' ? params.name : '';
      const args = isObj(params.arguments) ? params.arguments : {};
      const isLead = TOOLS.some((t) => t.name === name);
      if (!isLead && !BLOG_TOOLS.some((t) => t.name === name)) return rpcError(id, -32602, `Unknown tool: ${name}`);
      try {
        // Blog tools never open the leads store.
        const result = isLead ? await runTool(name, args, await store(), deps) : await callBlogTool(name, args, await deps.getBlog());
        return { jsonrpc: '2.0', id, result: result ?? toolError('Unknown tool.') };
      } catch (err) {
        deps.log(`mcp: ${name} failed`, errorStatus(err));
        const failed = isLead ? 'The leads store' : 'The blog connector';
        return { jsonrpc: '2.0', id, result: toolError(`${failed} could not finish this. Try again in a moment.`) };
      }
    }
    default:
      return rpcError(id, -32601, `Method not found: ${m.method}`);
  }
}

export async function handleMcp(req: McpReq, deps: McpDeps): Promise<McpRes> {
  if (req.method !== 'POST') {
    return { status: 405, headers: { Allow: 'POST', 'Cache-Control': 'no-store' } };
  }

  const header = req.headers.authorization ?? '';
  const match = /^Bearer\s+([A-Za-z0-9._~+/-]+=*)$/i.exec(header.trim());
  const bearer = match?.[1];
  if (!bearer) return unauthorized(deps, false);
  try {
    const auth = await deps.getAuth();
    if (!auth) return { status: 503, headers: { ...JSON_HEADERS }, jsonBody: { error: 'not_configured' } };
    const grant = await auth.get('access', bearer, deps.now());
    if (!grant || !sameResource(grant.resource, deps.resource)) return unauthorized(deps, true);
  } catch (err) {
    deps.log('mcp: token check failed', errorStatus(err));
    return { status: 500, headers: { ...JSON_HEADERS }, jsonBody: { error: 'server_error' } };
  }

  if (req.tooLarge) return { status: 413, headers: { ...JSON_HEADERS }, jsonBody: rpcError(null, -32600, 'Request too large') };
  let body: RpcBody;
  try {
    const parsed = safeParse(rpcBodySchema, JSON.parse(req.text ?? ''));
    if (parsed.success) body = parsed.output;
  } catch {
    // an unparseable body gets the same -32700 below
  }
  if (body === undefined) return { status: 400, headers: { ...JSON_HEADERS }, jsonBody: rpcError(null, -32700, 'Parse error') };

  let cached: OutreachStore | undefined;
  const store = async (): Promise<OutreachStore> => {
    if (!cached) {
      const s = await deps.getStore();
      if (!s) throw Object.assign(new Error('not configured'), { code: 'no_store' });
      cached = s;
    }
    return cached;
  };

  const batch = Array.isArray(body);
  const messages: unknown[] = Array.isArray(body) ? body : [body];
  if (batch && messages.length === 0)
    return { status: 400, headers: { ...JSON_HEADERS }, jsonBody: rpcError(null, -32600, 'Invalid Request') };
  const responses: RpcResponse[] = [];
  for (const m of messages) {
    const r = await handleMessage(m, store, deps);
    if (r) responses.push(r);
  }
  if (responses.length === 0) return { status: 202, headers: { 'Cache-Control': 'no-store' } };
  return { status: 200, headers: { ...JSON_HEADERS }, jsonBody: batch ? responses : responses[0] };
}
