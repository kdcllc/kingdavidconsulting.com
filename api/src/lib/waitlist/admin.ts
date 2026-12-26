// SDK-free admin handlers for the waitlist: list, update, delete, and copy an entry into the outreach leads.
// Each handler checks the admin principal first. Logs carry only operation names and status codes.
import { LEAD_LIMITS, validateLead, type Lead } from '../../shared/outreach.js';
import {
  AGENT_STAGES,
  BUDGET_OPTIONS,
  HELP_OPTIONS,
  isWorkEmail,
  optionLabel,
  ORG_TYPES,
  START_OPTIONS,
  TOOLS,
  validateWaitlistUpdate,
  type WaitlistDeleteResponse,
  type WaitlistEntry,
  type WaitlistEntryResponse,
  type WaitlistListResponse,
  type WaitlistPromoteResponse,
} from '../../shared/waitlist.js';
import type { Req, Res } from '../http.js';
import { requireAdmin } from '../outreach/auth.js';
import { error, reply } from '../outreach/respond.js';
import type { OutreachStore } from '../outreach/store.js';
import type { WaitlistStore } from './store.js';

export interface WaitlistAdminParams {
  id?: string | undefined;
}

export interface WaitlistAdminDeps {
  /** Both getters resolve lazily (after the admin check); null when storage is not configured. */
  getWaitlist: () => Promise<WaitlistStore | null>;
  getOutreach: () => Promise<OutreachStore | null>;
  now: () => number;
  log: (...a: unknown[]) => void;
}

export type WaitlistAdminHandler = (req: Req, params: WaitlistAdminParams, deps: WaitlistAdminDeps) => Promise<Res>;

/** Entry ids are the SHA-256 hex of the normalized email. */
const ID_RE = /^[0-9a-f]{64}$/;

/** A table call failed; carries only the operation name and the error's status code. */
class StorageFailure extends Error {
  constructor(
    readonly op: string,
    readonly status: number | string,
  ) {
    super('storage failure');
  }
}

async function op<T>(name: string, fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    const e = err as { statusCode?: unknown; code?: unknown } | null;
    const status = typeof e?.statusCode === 'number' ? e.statusCode : typeof e?.code === 'string' ? e.code : 'unknown';
    throw new StorageFailure(name, status);
  }
}

/** Admin check, then method check, then the handler; any throw becomes a 500. */
function handler(method: string, fn: WaitlistAdminHandler): WaitlistAdminHandler {
  return async (req, params, deps) => {
    const denied = requireAdmin(req);
    if (denied) return denied;
    if (String(req.method ?? '').toUpperCase() !== method) return error(405, 'Method not allowed');
    try {
      return await fn(req, params, deps);
    } catch (err) {
      if (err instanceof StorageFailure) {
        deps.log('waitlist admin: storage error', err.op, err.status);
        return error(500, 'Storage error');
      }
      deps.log('waitlist admin: handler failed', (err as { name?: unknown } | null)?.name ?? 'unknown');
      return error(500, 'Server error');
    }
  };
}

const validId = (params: WaitlistAdminParams): string | null => (typeof params.id === 'string' && ID_RE.test(params.id) ? params.id : null);

const badId = (): Res => error(400, 'Invalid id');
const notFound = (): Res => error(404, 'Waitlist entry not found');
const notConfigured = (): Res => error(503, 'Storage not configured');
const nowIso = (deps: WaitlistAdminDeps): string => new Date(deps.now()).toISOString();

type Body = { ok: true; value: unknown } | { ok: false; res: Res };

/** 413 for an oversized body, 415 unless application/json, 400 for malformed JSON. */
function readJson(req: Req): Body {
  if (req.tooLarge) return { ok: false, res: error(413, 'Request body too large') };
  const type = (req.headers['content-type'] ?? '').split(';')[0]?.trim().toLowerCase();
  if (type !== 'application/json') return { ok: false, res: error(415, 'Content-Type must be application/json') };
  try {
    return { ok: true, value: JSON.parse(req.text ?? '') as unknown };
  } catch {
    return { ok: false, res: error(400, 'Invalid JSON') };
  }
}

/** GET outreach/waitlist → 200 { entries }, newest first. */
export const handleWaitlistList = handler('GET', async (_req, _params, deps) => {
  const waitlist = await op('connect', () => deps.getWaitlist());
  if (!waitlist) return notConfigured();
  const entries = await op('list', () => waitlist.list());
  const body: WaitlistListResponse = { entries: entries.sort((a, b) => b.createdAt.localeCompare(a.createdAt)) };
  return reply(200, body);
});

/** PATCH outreach/waitlist/{id} { status?, outcome?, notes? } → 200 { entry }. */
export const handleWaitlistUpdate = handler('PATCH', async (req, params, deps) => {
  const id = validId(params);
  if (!id) return badId();
  const body = readJson(req);
  if (!body.ok) return body.res;
  const v = validateWaitlistUpdate(body.value);
  if (!v.ok) return reply(400, { errors: v.errors });
  const waitlist = await op('connect', () => deps.getWaitlist());
  if (!waitlist) return notConfigured();
  const existing = await op('get', () => waitlist.get(id));
  if (!existing) return notFound();
  const entry: WaitlistEntry = { ...existing, ...v.value, updatedAt: nowIso(deps) };
  await op('save', () => waitlist.save(entry));
  const out: WaitlistEntryResponse = { entry };
  return reply(200, out);
});

/** DELETE outreach/waitlist/{id} → 200 { ok: true }. A lead copied from the entry is kept. */
const handleWaitlistDelete = handler('DELETE', async (_req, params, deps) => {
  const id = validId(params);
  if (!id) return badId();
  const waitlist = await op('connect', () => deps.getWaitlist());
  if (!waitlist) return notConfigured();
  if (!(await op('delete', () => waitlist.deleteEntry(id)))) return notFound();
  const out: WaitlistDeleteResponse = { ok: true };
  return reply(200, out);
});

/** The single outreach/waitlist/{id} route: DELETE, otherwise PATCH (which answers 405 to any other method). */
export const handleWaitlistEntry: WaitlistAdminHandler = (req, params, deps) =>
  String(req.method ?? '').toUpperCase() === 'DELETE' ? handleWaitlistDelete(req, params, deps) : handleWaitlistUpdate(req, params, deps);

/** The lead this entry was already copied to, else any lead with the same email. */
async function findLead(outreach: OutreachStore, entry: WaitlistEntry): Promise<Lead | null> {
  if (entry.promotedLeadId) {
    const lead = await op('getLead', () => outreach.getLead(entry.promotedLeadId));
    if (lead) return lead;
  }
  const email = entry.email.toLowerCase();
  const leads = await op('listLeads', () => outreach.listLeads());
  return leads.find((l) => l.email.toLowerCase() === email) ?? null;
}

const orDash = (list: readonly { id: string; label: string }[], id: string): string => (id ? optionLabel(list, id) : '—');

function leadInput(entry: WaitlistEntry): Record<string, string> {
  const notes = [
    `Waitlist: ${entry.tier} ${entry.score}`,
    `org: ${optionLabel(ORG_TYPES, entry.orgType)}`,
    `stage: ${optionLabel(AGENT_STAGES, entry.agentStage)}`,
    `tools: ${entry.tools.map((t) => optionLabel(TOOLS, t)).join(', ')}`,
    `help: ${optionLabel(HELP_OPTIONS, entry.help)}`,
    `start: ${orDash(START_OPTIONS, entry.start)}`,
    `budget: ${orDash(BUDGET_OPTIONS, entry.budget)}`,
    `ref: ${entry.source.ref || '—'}`,
    `goal: ${entry.goal}`,
  ].join('; ');
  return {
    organization: isWorkEmail(entry.email) ? entry.email.slice(entry.email.lastIndexOf('@') + 1) : entry.name,
    type: entry.orgType === 'ministry' ? 'ministry' : 'business',
    contactName: entry.name,
    email: entry.email,
    website: '',
    country: '',
    status: 'new',
    notes: notes.slice(0, LEAD_LIMITS.notes),
    lastContactedAt: '',
    nextFollowUpAt: '',
    source: 'waitlist',
  };
}

/** POST outreach/waitlist/{id}/promote → 201 { entry, leadId, created: true }, or 200 with the existing lead. */
export const handleWaitlistPromote = handler('POST', async (_req, params, deps) => {
  const id = validId(params);
  if (!id) return badId();
  const waitlist = await op('connect', () => deps.getWaitlist());
  const outreach = await op('connect', () => deps.getOutreach());
  if (!waitlist || !outreach) return notConfigured();
  const entry = await op('get', () => waitlist.get(id));
  if (!entry) return notFound();

  const found = await findLead(outreach, entry);
  if (found) {
    let current = entry;
    // Also replaces an id that no longer resolves to a lead.
    if (entry.promotedLeadId !== found.id) {
      current = { ...entry, promotedLeadId: found.id, updatedAt: nowIso(deps) };
      await op('save', () => waitlist.save(current));
    }
    const out: WaitlistPromoteResponse = { entry: current, leadId: found.id, created: false };
    return reply(200, out);
  }

  const v = validateLead(leadInput(entry));
  if (!v.ok) return reply(400, { errors: v.errors });
  const now = nowIso(deps);
  const lead = await op('createLead', () => outreach.createLead(v.value, now));
  const updated: WaitlistEntry = {
    ...entry,
    promotedLeadId: lead.id,
    status: entry.status === 'new' ? 'contacted' : entry.status,
    updatedAt: now,
  };
  await op('save', () => waitlist.save(updated));
  const out: WaitlistPromoteResponse = { entry: updated, leadId: lead.id, created: true };
  return reply(201, out);
});
