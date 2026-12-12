// SDK-free outreach handlers: (req, params, deps) => Res. Each handler checks the admin principal first.
// Logs carry no lead data (no names, emails, notes): only operation names and status codes.
import {
  CONTACT_KINDS,
  IMPORT_MAX_ROWS,
  validateActivity,
  validateLead,
  type Activity,
  type ActivityCreatedResponse,
  type ActivityListResponse,
  type ImportResponse,
  type ImportRowError,
  type Lead,
  type LeadListResponse,
  type LeadResponse,
  type ValidationErrorResponse,
} from '../../shared/outreach.js'
import type { Req, Res } from '../http.js'
import { requireAdmin } from './auth.js'
import { error, noContent, reply } from './respond.js'
import type { OutreachStore } from './store.js'

export interface OutreachParams {
  id?: string
}

export interface OutreachDeps {
  /** Resolves the store lazily (after the admin check); null when storage is not configured. */
  getStore: () => Promise<OutreachStore | null>
  now: () => number
  log: (...a: unknown[]) => void
}

export type OutreachHandler = (req: Req, params: OutreachParams, deps: OutreachDeps) => Promise<Res>

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

/** A table call failed; carries only the operation name and the error's status code. */
class StorageFailure extends Error {
  constructor(
    readonly op: string,
    readonly status: number | string,
  ) {
    super('storage failure')
  }
}

/** Run one store operation; any throw becomes a StorageFailure (no error message or data kept). */
async function op<T>(name: string, fn: () => Promise<T>): Promise<T> {
  try {
    return await fn()
  } catch (err) {
    const e = err as { statusCode?: unknown; code?: unknown } | null
    const status = typeof e?.statusCode === 'number' ? e.statusCode : typeof e?.code === 'string' ? e.code : 'unknown'
    throw new StorageFailure(name, status)
  }
}

/** Convert a thrown failure into a 500 with no-store; logs op + status only. */
async function guarded(deps: OutreachDeps, fn: () => Promise<Res>): Promise<Res> {
  try {
    return await fn()
  } catch (err) {
    if (err instanceof StorageFailure) {
      deps.log('outreach: storage error', err.op, err.status)
      return error(500, 'Storage error')
    }
    deps.log('outreach: handler failed', (err as { name?: unknown } | null)?.name ?? 'unknown')
    return error(500, 'Server error')
  }
}

const isJson = (req: Req): boolean => {
  const ct = req.headers['content-type'] ?? ''
  return ct.split(';')[0].trim().toLowerCase() === 'application/json'
}

type Body = { ok: true; value: unknown } | { ok: false; res: Res }

/** 413 for an oversized body, 415 unless application/json, 400 for malformed JSON. */
function readJson(req: Req): Body {
  if (req.tooLarge) return { ok: false, res: error(413, 'Request body too large') }
  if (!isJson(req)) return { ok: false, res: error(415, 'Content-Type must be application/json') }
  try {
    return { ok: true, value: JSON.parse(req.text ?? '') as unknown }
  } catch {
    return { ok: false, res: error(400, 'Invalid JSON') }
  }
}

const validId = (params: OutreachParams): string | null =>
  typeof params.id === 'string' && UUID_RE.test(params.id) ? params.id : null

type StoreResult = { ok: true; store: OutreachStore } | { ok: false; res: Res }

async function store(deps: OutreachDeps): Promise<StoreResult> {
  const s = await op('connect', () => deps.getStore())
  return s ? { ok: true, store: s } : { ok: false, res: error(500, 'Storage not configured') }
}

const nowIso = (deps: OutreachDeps): string => new Date(deps.now()).toISOString()

const notFound = (): Res => error(404, 'Lead not found')

const validationFailed = (errors: ValidationErrorResponse['errors']): Res => {
  const body: ValidationErrorResponse = { errors }
  return reply(400, body)
}

const byUpdatedDesc = (a: Lead, b: Lead): number =>
  b.updatedAt.localeCompare(a.updatedAt) || b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id)

const byDateDesc = (a: Activity, b: Activity): number =>
  b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id)

// ---------------------------------------------------------------------------
// Handlers
// ---------------------------------------------------------------------------

/** GET outreach/leads → 200 { leads } sorted by updatedAt desc. */
export const listLeads: OutreachHandler = async (req, _params, deps) => {
  const denied = requireAdmin(req)
  if (denied) return denied
  return guarded(deps, async () => {
    const s = await store(deps)
    if (!s.ok) return s.res
    const leads = await op('listLeads', () => s.store.listLeads())
    const body: LeadListResponse = { leads: leads.sort(byUpdatedDesc) }
    return reply(200, body)
  })
}

/** POST outreach/leads → 201 { lead }, 400 { errors }. */
export const createLead: OutreachHandler = async (req, _params, deps) => {
  const denied = requireAdmin(req)
  if (denied) return denied
  const body = readJson(req)
  if (!body.ok) return body.res
  return guarded(deps, async () => {
    const v = validateLead(body.value)
    if (!v.ok) return validationFailed(v.errors)
    const s = await store(deps)
    if (!s.ok) return s.res
    const lead = await op('createLead', () => s.store.createLead(v.value, nowIso(deps)))
    const out: LeadResponse = { lead }
    return reply(201, out)
  })
}

/** PUT outreach/leads/{id} → 200 { lead }; keeps id and createdAt, sets updatedAt. */
export const updateLead: OutreachHandler = async (req, params, deps) => {
  const denied = requireAdmin(req)
  if (denied) return denied
  const id = validId(params)
  if (!id) return notFound()
  const body = readJson(req)
  if (!body.ok) return body.res
  return guarded(deps, async () => {
    const v = validateLead(body.value)
    if (!v.ok) return validationFailed(v.errors)
    const s = await store(deps)
    if (!s.ok) return s.res
    const existing = await op('getLead', () => s.store.getLead(id))
    if (!existing) return notFound()
    const lead: Lead = { ...v.value, id: existing.id, createdAt: existing.createdAt, updatedAt: nowIso(deps) }
    await op('saveLead', () => s.store.saveLead(lead))
    const out: LeadResponse = { lead }
    return reply(200, out)
  })
}

/** DELETE outreach/leads/{id} → 204; deletes the lead's activities too. */
export const deleteLead: OutreachHandler = async (req, params, deps) => {
  const denied = requireAdmin(req)
  if (denied) return denied
  const id = validId(params)
  if (!id) return notFound()
  return guarded(deps, async () => {
    const s = await store(deps)
    if (!s.ok) return s.res
    const existing = await op('getLead', () => s.store.getLead(id))
    if (!existing) return notFound()
    await op('deleteLead', () => s.store.deleteLead(id))
    return noContent()
  })
}

/** GET outreach/leads/{id}/activities → 200 { activities } sorted by date desc, then createdAt desc. */
export const listActivities: OutreachHandler = async (req, params, deps) => {
  const denied = requireAdmin(req)
  if (denied) return denied
  const id = validId(params)
  if (!id) return notFound()
  return guarded(deps, async () => {
    const s = await store(deps)
    if (!s.ok) return s.res
    const existing = await op('getLead', () => s.store.getLead(id))
    if (!existing) return notFound()
    const activities = await op('listActivities', () => s.store.listActivities(id))
    const out: ActivityListResponse = { activities: activities.sort(byDateDesc) }
    return reply(200, out)
  })
}

/**
 * POST outreach/leads/{id}/activities → 201 { activity, lead }.
 * An email/call/meeting sets lead.lastContactedAt to the later of the existing value and the
 * activity date, and moves a `new` lead to `contacted`; a note leaves the lead unchanged.
 */
export const createActivity: OutreachHandler = async (req, params, deps) => {
  const denied = requireAdmin(req)
  if (denied) return denied
  const id = validId(params)
  if (!id) return notFound()
  const body = readJson(req)
  if (!body.ok) return body.res
  return guarded(deps, async () => {
    const v = validateActivity(body.value)
    if (!v.ok) return validationFailed(v.errors)
    const s = await store(deps)
    if (!s.ok) return s.res
    const existing = await op('getLead', () => s.store.getLead(id))
    if (!existing) return notFound()
    const now = nowIso(deps)
    const activity = await op('addActivity', () => s.store.addActivity(id, v.value, now))
    let lead = existing
    if (CONTACT_KINDS.includes(activity.kind)) {
      const lastContactedAt =
        existing.lastContactedAt && existing.lastContactedAt > activity.date ? existing.lastContactedAt : activity.date
      const status = existing.status === 'new' ? 'contacted' : existing.status
      if (lastContactedAt !== existing.lastContactedAt || status !== existing.status) {
        lead = { ...existing, lastContactedAt, status, updatedAt: now }
        await op('saveLead', () => s.store.saveLead(lead))
      }
    }
    const out: ActivityCreatedResponse = { activity, lead }
    return reply(201, out)
  })
}

/** Dedupe keys: lowercase email, or (no email) lowercase organization + website. */
const dedupeKey = (l: Pick<Lead, 'email' | 'organization' | 'website'>): string =>
  l.email
    ? `email:${l.email.toLowerCase()}`
    : `org:${l.organization.toLowerCase()}\u0000${l.website.toLowerCase()}`

/**
 * POST outreach/import { leads: unknown[] } → 200 { created, skipped, errors }.
 * Rows are validated one by one; duplicates of an existing lead or of an earlier row are skipped.
 */
export const importLeads: OutreachHandler = async (req, _params, deps) => {
  const denied = requireAdmin(req)
  if (denied) return denied
  const body = readJson(req)
  if (!body.ok) return body.res
  return guarded(deps, async () => {
    const raw = body.value
    const rows =
      raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? (raw as { leads?: unknown }).leads : undefined
    if (!Array.isArray(rows)) return validationFailed({ leads: 'invalid' })
    if (rows.length > IMPORT_MAX_ROWS) return validationFailed({ leads: 'too_long' })
    const s = await store(deps)
    if (!s.ok) return s.res
    const existing = await op('listLeads', () => s.store.listLeads())
    const seen = new Set<string>()
    for (const l of existing) {
      if (l.email) seen.add(dedupeKey(l))
      seen.add(dedupeKey({ email: '', organization: l.organization, website: l.website }))
    }
    const result: ImportResponse = { created: 0, skipped: 0, errors: [] }
    const now = nowIso(deps)
    for (let row = 0; row < rows.length; row++) {
      const v = validateLead(rows[row])
      if (!v.ok) {
        const e: ImportRowError = { row, errors: v.errors }
        result.errors.push(e)
        continue
      }
      const key = dedupeKey(v.value)
      if (seen.has(key)) {
        result.skipped += 1
        continue
      }
      await op('importLead', () => s.store.createLead(v.value, now))
      seen.add(key)
      if (v.value.email) seen.add(dedupeKey({ ...v.value, email: '' }))
      result.created += 1
    }
    return reply(200, result)
  })
}

// ---------------------------------------------------------------------------
// Routers (one Azure Function per route; dispatch on req.method)
// ---------------------------------------------------------------------------

function router(table: Record<string, OutreachHandler>): OutreachHandler {
  return async (req, params, deps) => {
    const h = table[String(req.method ?? '').toUpperCase()]
    if (h) return h(req, params, deps)
    return requireAdmin(req) ?? error(405, 'Method not allowed')
  }
}

export const handleLeads = router({ GET: listLeads, POST: createLead })
export const handleLead = router({ PUT: updateLead, DELETE: deleteLead })
export const handleActivities = router({ GET: listActivities, POST: createActivity })
export const handleImport = router({ POST: importLeads })

/** Registration table for api/src/index.ts, keyed like OUTREACH_FUNCTION_ROUTES. */
export const OUTREACH_HANDLERS = {
  leads: { methods: ['GET', 'POST'], handler: handleLeads },
  lead: { methods: ['PUT', 'DELETE'], handler: handleLead },
  activities: { methods: ['GET', 'POST'], handler: handleActivities },
  import: { methods: ['POST'], handler: handleImport },
} as const satisfies Record<string, { methods: readonly ('GET' | 'POST' | 'PUT' | 'DELETE')[]; handler: OutreachHandler }>
