// Shared outreach contract: used by the admin UI (app/src/admin) and the Azure Functions API.
// Dependency-free; no imports, no environment access, no enums or namespaces
// (the app type-checks this file with erasableSyntaxOnly).

// ---------------------------------------------------------------------------
// Enumerations (const arrays + derived union types)
// ---------------------------------------------------------------------------

export const LEAD_TYPES = ['ministry', 'business', 'nonprofit', 'partner'] as const
export type LeadType = (typeof LEAD_TYPES)[number]
export const DEFAULT_LEAD_TYPE: LeadType = 'business'

export const LEAD_TYPE_LABELS: Readonly<Record<LeadType, string>> = {
  ministry: 'Ministry',
  business: 'Business',
  nonprofit: 'Nonprofit',
  partner: 'Partner',
}

export const LEAD_STATUSES = [
  'new',
  'contacted',
  'replied',
  'meeting',
  'proposal',
  'won',
  'lost',
  'do_not_contact',
] as const
export type LeadStatus = (typeof LEAD_STATUSES)[number]
export const DEFAULT_LEAD_STATUS: LeadStatus = 'new'

export const LEAD_STATUS_LABELS: Readonly<Record<LeadStatus, string>> = {
  new: 'New',
  contacted: 'Contacted',
  replied: 'Replied',
  meeting: 'Meeting',
  proposal: 'Proposal',
  won: 'Won',
  lost: 'Lost',
  do_not_contact: 'Do not contact',
}

/** Statuses for which no follow-up is due any more. */
export const CLOSED_LEAD_STATUSES: readonly LeadStatus[] = ['won', 'lost', 'do_not_contact']

export const ACTIVITY_KINDS = ['email', 'call', 'meeting', 'note'] as const
export type ActivityKind = (typeof ACTIVITY_KINDS)[number]

/** Activity kinds that count as contact with the lead (a plain note does not). */
export const CONTACT_KINDS: readonly ActivityKind[] = ['email', 'call', 'meeting']

// ---------------------------------------------------------------------------
// Limits
// ---------------------------------------------------------------------------

/** Maximum lengths (characters, after trimming/normalizing). organization is required. */
export const LEAD_LIMITS = {
  organization: 200,
  contactName: 120,
  email: 254,
  website: 300,
  country: 80,
  notes: 4000,
  source: 120,
} as const

export const ACTIVITY_LIMITS = {
  summary: 2000,
} as const

/** Maximum rows in one import batch. */
export const IMPORT_MAX_ROWS = 50

/** Maximum UTF-8 bytes of the JSON body of one import batch. */
export const IMPORT_MAX_BYTES = 24 * 1024

// ---------------------------------------------------------------------------
// Shapes
// ---------------------------------------------------------------------------

/** Editable lead fields. Optional values are '' when absent; dates are YYYY-MM-DD or ''. */
export interface LeadInput {
  organization: string
  type: LeadType
  contactName: string
  email: string
  website: string
  country: string
  status: LeadStatus
  notes: string
  lastContactedAt: string
  nextFollowUpAt: string
  source: string
}

export interface Lead extends LeadInput {
  id: string
  /** ISO 8601 timestamp. */
  createdAt: string
  /** ISO 8601 timestamp. */
  updatedAt: string
}

export interface ActivityInput {
  kind: ActivityKind
  /** YYYY-MM-DD */
  date: string
  summary: string
}

export interface Activity extends ActivityInput {
  id: string
  leadId: string
  /** ISO 8601 timestamp. */
  createdAt: string
}

/** Field error codes used in `errors` maps ('form' is the key for a non-object body). */
export type OutreachFieldError = 'required' | 'too_long' | 'invalid'

export type ValidationErrors = Record<string, string>

export type OutreachValidationResult<T> = { ok: true; value: T } | { ok: false; errors: ValidationErrors }

export type LeadValidationResult = OutreachValidationResult<LeadInput>
export type ActivityValidationResult = OutreachValidationResult<ActivityInput>

// ---------------------------------------------------------------------------
// HTTP contract (single source for the API and the admin UI)
// ---------------------------------------------------------------------------

/**
 * Azure Functions `route` values (the Functions host adds the `/api` prefix).
 * Routes must not start with `admin` (reserved by the Functions host).
 *
 * Methods:
 *   leads       GET  list leads            → 200 LeadListResponse
 *               POST create a lead          → 201 LeadResponse
 *   lead        PUT  update a lead          → 200 LeadResponse
 *               DELETE delete a lead        → 204 (no body)
 *   activities  GET  list a lead's activity → 200 ActivityListResponse
 *               POST add an activity        → 201 ActivityCreatedResponse
 *   import      POST import a batch         → 200 ImportResponse
 *
 * Status codes:
 *   200 list / update / import
 *   201 create (lead or activity)
 *   204 delete
 *   400 validation failure (ValidationErrorResponse) or malformed JSON body (ErrorResponse)
 *   401 signed out (no client principal)
 *   403 signed in without the `admin` role
 *   404 lead not found
 *   405 method not allowed on this route
 *   413 request body over 32 KiB
 *   415 request body is not application/json
 *   500 storage failure (ErrorResponse)
 */
export const OUTREACH_FUNCTION_ROUTES = {
  leads: 'outreach/leads',
  lead: 'outreach/leads/{id}',
  activities: 'outreach/leads/{id}/activities',
  import: 'outreach/import',
} as const

/** Browser-side URLs for the routes above; ids are URI-encoded. */
export const OUTREACH_ENDPOINTS = {
  leads: '/api/outreach/leads',
  lead: (id: string): string => `/api/outreach/leads/${encodeURIComponent(id)}`,
  activities: (id: string): string => `/api/outreach/leads/${encodeURIComponent(id)}/activities`,
  import: '/api/outreach/import',
} as const

export interface LeadListResponse {
  leads: Lead[]
}

export interface LeadResponse {
  lead: Lead
}

export interface ActivityListResponse {
  activities: Activity[]
}

export interface ActivityCreatedResponse {
  activity: Activity
  lead: Lead
}

export interface ImportRequest {
  leads: unknown[]
}

export interface ImportRowError {
  /** 0-based index of the row in the submitted batch. */
  row: number
  errors: ValidationErrors
}

export interface ImportResponse {
  created: number
  skipped: number
  errors: ImportRowError[]
}

export interface ValidationErrorResponse {
  errors: ValidationErrors
}

export interface ErrorResponse {
  error: string
}

// ---------------------------------------------------------------------------
// CSV import
// ---------------------------------------------------------------------------

/** Lowercase CSV header names accepted for each lead field. No alias appears under two fields. */
export const CSV_HEADER_ALIASES: Record<keyof LeadInput, string[]> = {
  organization: ['organization', 'organisation', 'org', 'ministry', 'company', 'name'],
  type: ['type', 'lead type', 'category'],
  contactName: ['contact', 'contact name', 'contactname', 'contact person'],
  email: ['email', 'e-mail', 'email address'],
  website: ['website', 'url', 'site', 'web'],
  country: ['country', 'location'],
  status: ['status', 'stage'],
  notes: ['notes', 'note', 'comments'],
  lastContactedAt: ['last contacted', 'last contact', 'last contacted at', 'lastcontactedat'],
  nextFollowUpAt: ['next follow-up', 'next follow up', 'follow up', 'follow-up', 'next follow-up at', 'nextfollowupat'],
  source: ['source', 'lead source'],
}

// ---------------------------------------------------------------------------
// Validators and normalizers
// ---------------------------------------------------------------------------

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  v !== null && typeof v === 'object' && !Array.isArray(v)

/** Collapse a label or key ("Do not contact", "do-not-contact") to a key form ("do_not_contact"). */
const toKey = (value: string): string => value.trim().toLowerCase().replace(/[\s-]+/g, '_')

function normalizeFrom<K extends string>(
  value: string,
  keys: readonly K[],
  labels: Readonly<Record<K, string>>,
): K | undefined {
  if (typeof value !== 'string') return undefined
  const k = toKey(value)
  if (!k) return undefined
  return keys.find((key) => key === k || toKey(labels[key]) === k)
}

/** Map a case-insensitive type key or label to a LeadType; undefined when unknown or blank. */
export function normalizeType(value: string): LeadType | undefined {
  return normalizeFrom(value, LEAD_TYPES, LEAD_TYPE_LABELS)
}

/** Map a case-insensitive status key or label to a LeadStatus; undefined when unknown or blank. */
export function normalizeStatus(value: string): LeadStatus | undefined {
  return normalizeFrom(value, LEAD_STATUSES, LEAD_STATUS_LABELS)
}

/** True for a real calendar date written as YYYY-MM-DD. */
export function isIsoDate(value: unknown): value is string {
  if (typeof value !== 'string') return false
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!m) return false
  const year = Number(m[1])
  const month = Number(m[2])
  const day = Number(m[3])
  if (month < 1 || month > 12 || day < 1) return false
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
  const daysInMonth = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1]
  return day <= daysInMonth
}

/** True for a plausible email address (one @, dotted domain, no whitespace). */
function isEmailShape(s: string): boolean {
  if (s.length === 0 || /\s/.test(s)) return false
  const parts = s.split('@')
  if (parts.length !== 2) return false
  const [local, domain] = parts
  return local.length > 0 && domain.includes('.') && !domain.startsWith('.') && !domain.endsWith('.')
}

const SCHEME_RE = /^[a-z][a-z0-9+.-]*:\/\//i
const HTTP_URL_RE = /^https?:\/\/[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+(?::\d{1,5})?(?:[/?#]\S*)?$/iu

/**
 * Normalize a website: '' stays ''; a bare domain gets an https:// prefix.
 * Returns undefined when the value is not an http(s) URL with a dotted host.
 */
export function normalizeWebsite(value: string): string | undefined {
  const v = value.trim()
  if (!v) return ''
  const url = SCHEME_RE.test(v) ? v : `https://${v}`
  return HTTP_URL_RE.test(url) ? url : undefined
}

/**
 * Read an optional string field: absent (undefined/null) → '', string → trimmed,
 * anything else → null (a field error).
 */
function readString(input: Record<string, unknown>, key: string): string | null {
  const v = input[key]
  if (v === undefined || v === null) return ''
  return typeof v === 'string' ? v.trim() : null
}

/**
 * Validate and normalize a lead. Never throws.
 * Trims strings, lowercases email, prefixes bare-domain websites with https://,
 * defaults type/status when blank and accepts their keys or labels (any case).
 */
export function validateLead(raw: unknown): LeadValidationResult {
  if (!isPlainObject(raw)) return { ok: false, errors: { form: 'invalid' } }
  const errors: ValidationErrors = {}

  const text = (key: keyof typeof LEAD_LIMITS, required = false): string => {
    const v = readString(raw, key)
    if (v === null) {
      errors[key] = 'invalid'
      return ''
    }
    if (required && !v) errors[key] = 'required'
    else if (v.length > LEAD_LIMITS[key]) errors[key] = 'too_long'
    return v
  }

  const organization = text('organization', true)
  const contactName = text('contactName')
  const country = text('country')
  const notes = text('notes')
  const source = text('source')

  let email = ''
  const rawEmail = readString(raw, 'email')
  if (rawEmail === null) errors.email = 'invalid'
  else {
    email = rawEmail.toLowerCase()
    if (email.length > LEAD_LIMITS.email) errors.email = 'too_long'
    else if (email && !isEmailShape(email)) errors.email = 'invalid'
  }

  let website = ''
  const rawWebsite = readString(raw, 'website')
  if (rawWebsite === null) errors.website = 'invalid'
  else {
    const normalized = normalizeWebsite(rawWebsite)
    if (normalized === undefined) errors.website = 'invalid'
    else if (normalized.length > LEAD_LIMITS.website) errors.website = 'too_long'
    else website = normalized
  }

  let type: LeadType = DEFAULT_LEAD_TYPE
  const rawType = readString(raw, 'type')
  if (rawType === null) errors.type = 'invalid'
  else if (rawType) {
    const t = normalizeType(rawType)
    if (t) type = t
    else errors.type = 'invalid'
  }

  let status: LeadStatus = DEFAULT_LEAD_STATUS
  const rawStatus = readString(raw, 'status')
  if (rawStatus === null) errors.status = 'invalid'
  else if (rawStatus) {
    const s = normalizeStatus(rawStatus)
    if (s) status = s
    else errors.status = 'invalid'
  }

  const date = (key: 'lastContactedAt' | 'nextFollowUpAt'): string => {
    const v = readString(raw, key)
    if (v === null || (v && !isIsoDate(v))) {
      errors[key] = 'invalid'
      return ''
    }
    return v
  }
  const lastContactedAt = date('lastContactedAt')
  const nextFollowUpAt = date('nextFollowUpAt')

  if (Object.keys(errors).length > 0) return { ok: false, errors }
  return {
    ok: true,
    value: {
      organization,
      type,
      contactName,
      email,
      website,
      country,
      status,
      notes,
      lastContactedAt,
      nextFollowUpAt,
      source,
    },
  }
}

/** Validate and normalize an activity entry. Never throws. Summary may be empty. */
export function validateActivity(raw: unknown): ActivityValidationResult {
  if (!isPlainObject(raw)) return { ok: false, errors: { form: 'invalid' } }
  const errors: ValidationErrors = {}

  const rawKind = readString(raw, 'kind')
  const kindKey = rawKind === null ? '' : rawKind.toLowerCase()
  const kind = ACTIVITY_KINDS.find((k) => k === kindKey)
  if (rawKind === '') errors.kind = 'required'
  else if (!kind) errors.kind = 'invalid'

  const date = readString(raw, 'date')
  if (date === '') errors.date = 'required'
  else if (date === null || !isIsoDate(date)) errors.date = 'invalid'

  const summary = readString(raw, 'summary')
  if (summary === null) errors.summary = 'invalid'
  else if (summary.length > ACTIVITY_LIMITS.summary) errors.summary = 'too_long'

  if (Object.keys(errors).length > 0 || !kind || date === null || summary === null) return { ok: false, errors }
  return { ok: true, value: { kind, date, summary } }
}

/**
 * True when the lead has a follow-up date (YYYY-MM-DD) on or before `today` (YYYY-MM-DD)
 * and its status is not closed (won, lost, do_not_contact).
 */
export function isFollowUpDue(lead: Pick<Lead, 'nextFollowUpAt' | 'status'>, today: string): boolean {
  const next = typeof lead.nextFollowUpAt === 'string' ? lead.nextFollowUpAt.trim() : ''
  if (!next || !isIsoDate(next)) return false
  if (CLOSED_LEAD_STATUSES.includes(lead.status)) return false
  return next <= today
}
