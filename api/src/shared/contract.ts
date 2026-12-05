// Shared contact contract: used by the browser form and the Azure Functions API.
// Dependency-free; no imports, no environment access.

export const TOPICS = [
  { id: 'ai-strategy', label: 'AI strategy and roadmap' },
  { id: 'copilot', label: 'Microsoft Copilot consulting' },
  { id: 'ai-agents', label: 'AI agent development on Azure' },
  { id: 'azure-migration', label: 'Azure migration and modernization' },
  { id: 'dotnet-modernization', label: '.NET modernization' },
  { id: 'cost-optimization', label: 'Azure cost optimization' },
  { id: 'ministries', label: 'Ministries and nonprofits' },
  { id: 'other', label: 'Something else' },
] as const

export type TopicId = (typeof TOPICS)[number]['id']

export const DEFAULT_TOPIC: TopicId = 'other'

export const LIMITS = {
  nameMax: 100,
  emailMax: 254,
  companyMax: 120,
  messageMin: 10,
  messageMax: 5000,
} as const

/** Hidden spam-trap field name (not an autofillable name). */
export const HONEYPOT_FIELD = 'kdc_hp'

export const CONTACT_ENDPOINT = '/api/contact'

/** Status pages the API redirects to. */
export const STATUS = {
  sent: {
    path: '/contact/thank-you',
    title: 'Message sent',
    body: 'Thank you. Your message has been sent and we will reply as soon as we can.',
  },
  error: {
    path: '/contact/error',
    title: 'Something went wrong',
    body: 'We could not send your message. Please try again in a little while.',
  },
} as const

export interface ContactInput {
  name: string
  email: string
  company?: string
  topic: TopicId
  message: string
}

export type FieldError = 'required' | 'too_long' | 'too_short' | 'invalid'

export type ContactErrors = Partial<Record<'name' | 'email' | 'company' | 'topic' | 'message' | 'form', FieldError>>

export type ApiResponse =
  | { ok: true }
  | { ok: false; error: 'invalid' | 'rate_limited' | 'server'; fields?: ContactErrors }

export type ValidationResult =
  | { ok: true; value: ContactInput }
  | { ok: false; errors: ContactErrors }

/** Trim and lowercase an email; non-strings become ''. */
export function normalizeEmail(s: unknown): string {
  return typeof s === 'string' ? s.trim().toLowerCase() : ''
}

/** True for a plausible email address (one @, dotted domain, no whitespace). */
export function isEmail(s: unknown): boolean {
  if (typeof s !== 'string' || s.length === 0 || s.length > LIMITS.emailMax) return false
  if (/\s/.test(s)) return false
  const parts = s.split('@')
  if (parts.length !== 2) return false
  const [local, domain] = parts
  return local.length > 0 && domain.includes('.') && !domain.startsWith('.') && !domain.endsWith('.')
}

export function isTopicId(s: unknown): s is TopicId {
  return typeof s === 'string' && TOPICS.some((t) => t.id === s)
}

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  v !== null && typeof v === 'object' && !Array.isArray(v)

/** Validate a contact submission. Never throws. */
export function validateContact(input: unknown): ValidationResult {
  if (!isPlainObject(input)) return { ok: false, errors: { form: 'invalid' } }
  const errors: ContactErrors = {}

  const name = typeof input.name === 'string' ? input.name.trim() : ''
  if (!name) errors.name = 'required'
  else if (name.length > LIMITS.nameMax) errors.name = 'too_long'

  const email = normalizeEmail(input.email)
  if (!email) errors.email = 'required'
  else if (email.length > LIMITS.emailMax) errors.email = 'too_long'
  else if (!isEmail(email)) errors.email = 'invalid'

  // Absent (undefined/null) or blank company is fine; any other non-string is a field error.
  const rawCompany = input.company
  const company = typeof rawCompany === 'string' ? rawCompany.trim() : ''
  if (rawCompany !== undefined && rawCompany !== null && typeof rawCompany !== 'string') errors.company = 'invalid'
  else if (company.length > LIMITS.companyMax) errors.company = 'too_long'

  const topic = input.topic
  if (!isTopicId(topic)) errors.topic = 'invalid'

  const message = typeof input.message === 'string' ? input.message.trim() : ''
  if (message.length < LIMITS.messageMin) errors.message = 'too_short'
  else if (message.length > LIMITS.messageMax) errors.message = 'too_long'

  if (Object.keys(errors).length > 0 || !isTopicId(topic)) return { ok: false, errors }
  const value: ContactInput = { name, email, topic, message }
  if (company) value.company = company
  return { ok: true, value }
}

/** True when the honeypot field holds a non-blank string. */
export function isHoneypotFilled(input: unknown): boolean {
  if (!isPlainObject(input)) return false
  const v = input[HONEYPOT_FIELD]
  return typeof v === 'string' && v.trim().length > 0
}
