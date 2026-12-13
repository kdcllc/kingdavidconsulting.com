// SDK-free outreach handlers: (req, params, deps) => Res. Each handler checks the admin principal first.
// Logs carry no lead data (no names, emails, notes): only operation names and status codes.
import {
  ACTIVITY_LIMITS,
  CONTACT_KINDS,
  EMAIL_ERRORS,
  IMPORT_MAX_ROWS,
  lastEmailWithin,
  validateActivity,
  validateEmailDraft,
  validateLead,
  type Activity,
  type ActivityCreatedResponse,
  type ActivityListResponse,
  type EmailPreviewResponse,
  type EmailSentResponse,
  type ImportResponse,
  type ImportRowError,
  type Lead,
  type LeadListResponse,
  type LeadResponse,
  type RecentlyEmailedResponse,
  type ValidationErrorResponse,
} from '../../shared/outreach.js'
import type { Req, Res } from '../http.js'
import { MailThrottledError, type Mailer } from '../mailer.js'
import { requireAdmin } from './auth.js'
import { buildProposalEmail, type EmailConfig } from './email.js'
import { error, noContent, reply } from './respond.js'
import type { OutreachStore } from './store.js'

export interface OutreachParams {
  id?: string
}

/** Outreach email settings plus a mailer bound to the ACS client. */
export interface EmailSender {
  config: EmailConfig
  mailer: Mailer
}

export interface OutreachDeps {
  /** Resolves the store lazily (after the admin check); null when storage is not configured. */
  getStore: () => Promise<OutreachStore | null>
  now: () => number
  log: (...a: unknown[]) => void
  /** Resolves outreach email lazily; absent or null means email is not configured (503). */
  getEmail?: () => Promise<EmailSender | null>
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
    const lead = await recordContact(s.store, existing, activity, now)
    const out: ActivityCreatedResponse = { activity, lead }
    return reply(201, out)
  })
}

/**
 * After an activity is stored: an email/call/meeting sets lastContactedAt to the later of the
 * existing value and the activity date and moves a `new` lead to `contacted`; a note changes nothing.
 * Returns the lead as it now stands.
 */
async function recordContact(st: OutreachStore, existing: Lead, activity: Activity, now: string): Promise<Lead> {
  if (!CONTACT_KINDS.includes(activity.kind)) return existing
  const lastContactedAt =
    existing.lastContactedAt && existing.lastContactedAt > activity.date ? existing.lastContactedAt : activity.date
  const status = existing.status === 'new' ? 'contacted' : existing.status
  if (lastContactedAt === existing.lastContactedAt && status === existing.status) return existing
  const lead: Lead = { ...existing, lastContactedAt, status, updatedAt: now }
  await op('saveLead', () => st.saveLead(lead))
  return lead
}

// ---------------------------------------------------------------------------
// Proposal email (preview, then send one message to one lead)
// ---------------------------------------------------------------------------

const todayUtc = (deps: OutreachDeps): string => nowIso(deps).slice(0, 10)

type EmailContext =
  | { ok: false; res: Res }
  | {
      ok: true
      store: OutreachStore
      sender: EmailSender
      lead: Lead
      draft: { subject: string; body: string; proposalUrl: string }
      recentlyEmailedOn: string
      confirmRecent: boolean
    }

/**
 * Shared checks for both email routes, in order: validation 400, not configured 503,
 * unknown lead 404, do_not_contact / no email 422. Also finds the last email within the window.
 */
async function emailContext(body: unknown, id: string, deps: OutreachDeps): Promise<EmailContext> {
  const v = validateEmailDraft(body)
  if (!v.ok) return { ok: false, res: validationFailed(v.errors) }
  const sender = deps.getEmail ? await deps.getEmail() : null
  if (!sender) {
    deps.log('outreach: email not configured')
    return { ok: false, res: error(503, EMAIL_ERRORS.notConfigured) }
  }
  const s = await store(deps)
  if (!s.ok) return s
  const lead = await op('getLead', () => s.store.getLead(id))
  if (!lead) return { ok: false, res: notFound() }
  if (lead.status === 'do_not_contact') return { ok: false, res: error(422, EMAIL_ERRORS.doNotContact) }
  if (!lead.email) return { ok: false, res: error(422, EMAIL_ERRORS.noEmail) }
  const activities = await op('listActivities', () => s.store.listActivities(id))
  const confirmRecent = (body as { confirmRecent?: unknown }).confirmRecent === true
  return {
    ok: true,
    store: s.store,
    sender,
    lead,
    draft: v.value,
    recentlyEmailedOn: lastEmailWithin(activities, todayUtc(deps)),
    confirmRecent,
  }
}

/** POST outreach/leads/{id}/email/preview { subject, body, proposalUrl } → 200 { preview }. Sends nothing. */
export const previewEmail: OutreachHandler = async (req, params, deps) => {
  const denied = requireAdmin(req)
  if (denied) return denied
  const id = validId(params)
  if (!id) return notFound()
  const body = readJson(req)
  if (!body.ok) return body.res
  return guarded(deps, async () => {
    const c = await emailContext(body.value, id, deps)
    if (!c.ok) return c.res
    const built = buildProposalEmail({ config: c.sender.config, lead: c.lead, draft: c.draft })
    const out: EmailPreviewResponse = { preview: { ...built.preview, recentlyEmailedOn: c.recentlyEmailedOn } }
    return reply(200, out)
  })
}

/**
 * POST outreach/leads/{id}/email { subject, body, proposalUrl, confirmRecent? } → 201 { activity, lead }.
 * Sends one message to the lead's own address, then logs an email activity dated today (UTC).
 * 409 when the lead was emailed within EMAIL_RECENT_DAYS and confirmRecent is not true.
 */
export const sendEmail: OutreachHandler = async (req, params, deps) => {
  const denied = requireAdmin(req)
  if (denied) return denied
  const id = validId(params)
  if (!id) return notFound()
  const body = readJson(req)
  if (!body.ok) return body.res
  return guarded(deps, async () => {
    const c = await emailContext(body.value, id, deps)
    if (!c.ok) return c.res
    if (c.recentlyEmailedOn && !c.confirmRecent) {
      const recent: RecentlyEmailedResponse = { error: 'recently_emailed', lastEmailedOn: c.recentlyEmailedOn }
      return reply(409, recent)
    }
    const built = buildProposalEmail({ config: c.sender.config, lead: c.lead, draft: c.draft })
    try {
      await c.sender.mailer.send(built.message)
    } catch (err) {
      if (err instanceof MailThrottledError) {
        deps.log('outreach: email throttled')
        return error(429, EMAIL_ERRORS.busy)
      }
      const e = err as { statusCode?: unknown; code?: unknown } | null
      deps.log('outreach: email send failed', typeof e?.statusCode === 'number' ? e.statusCode : typeof e?.code === 'string' ? e.code : 'unknown')
      return error(502, EMAIL_ERRORS.sendFailed)
    }
    const now = nowIso(deps)
    const summary = (`Sent "${built.preview.subject}"` + (c.draft.proposalUrl ? `\nProposal: ${c.draft.proposalUrl}` : '')).slice(
      0,
      ACTIVITY_LIMITS.summary,
    )
    const activity = await op('addActivity', () =>
      c.store.addActivity(id, { kind: 'email', date: todayUtc(deps), summary }, now),
    )
    const lead = await recordContact(c.store, c.lead, activity, now)
    const out: EmailSentResponse = { activity, lead }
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
export const handleEmailPreview = router({ POST: previewEmail })
export const handleEmail = router({ POST: sendEmail })

/** Registration table for api/src/index.ts, keyed like OUTREACH_FUNCTION_ROUTES. */
export const OUTREACH_HANDLERS = {
  leads: { methods: ['GET', 'POST'], handler: handleLeads },
  lead: { methods: ['PUT', 'DELETE'], handler: handleLead },
  activities: { methods: ['GET', 'POST'], handler: handleActivities },
  import: { methods: ['POST'], handler: handleImport },
  emailPreview: { methods: ['POST'], handler: handleEmailPreview },
  email: { methods: ['POST'], handler: handleEmail },
} as const satisfies Record<string, { methods: readonly ('GET' | 'POST' | 'PUT' | 'DELETE')[]; handler: OutreachHandler }>
