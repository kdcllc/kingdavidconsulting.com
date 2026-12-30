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
  { id: 'privacy', label: 'Privacy request' },
  { id: 'other', label: 'Something else' },
] as const;

export type TopicId = (typeof TOPICS)[number]['id'];

export const DEFAULT_TOPIC: TopicId = 'other';

export const LIMITS = {
  nameMax: 100,
  emailMax: 254,
  companyMax: 120,
  messageMin: 10,
  messageMax: 5000,
} as const;

/** Hidden spam-trap field name (not an autofillable name). */
export const HONEYPOT_FIELD = 'kdc_hp';

export const CONTACT_ENDPOINT = '/api/contact';

/** Math-challenge (spam check) surface. */
export const CHALLENGE_ENDPOINT = '/api/challenge';
export const CHALLENGE_TOKEN_FIELD = 'challengeToken';
export const CHALLENGE_ANSWER_FIELD = 'challengeAnswer';

export const CHALLENGE_LIMITS = {
  minAgeMs: 3000,
  maxAgeMs: 7200000,
  answerMaxLength: 3,
  questionMax: 200,
  tokenMax: 1024,
} as const;

export interface ChallengeResponse {
  question: string;
  token: string;
}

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
} as const;

/** First-touch marketing data sent with a contact submission. Every field is optional. */
export interface ContactAttribution {
  source?: string;
  medium?: string;
  campaign?: string;
  content?: string;
  term?: string;
  referrer?: string;
  landingPath?: string;
}

export const ATTRIBUTION_LIMITS = { utm: 100, referrer: 300, landingPath: 200 } as const;

export interface ContactInput {
  name: string;
  email: string;
  company?: string;
  topic: TopicId;
  message: string;
  attribution?: ContactAttribution;
}

export type FieldError = 'required' | 'too_long' | 'too_short' | 'invalid' | 'expired';

export type ContactErrors = Partial<Record<'name' | 'email' | 'company' | 'topic' | 'message' | 'form' | 'challenge', FieldError>>;

export type ApiResponse = { ok: true } | { ok: false; error: 'invalid' | 'rate_limited' | 'server'; fields?: ContactErrors };

export type ValidationResult = { ok: true; value: ContactInput } | { ok: false; errors: ContactErrors };

/** Trim and lowercase an email; non-strings become ''. */
export function normalizeEmail(s: unknown): string {
  return typeof s === 'string' ? s.trim().toLowerCase() : '';
}

/** True for a plausible email address (one @, dotted domain, no whitespace). */
export function isEmail(s: unknown): boolean {
  if (typeof s !== 'string' || s.length === 0 || s.length > LIMITS.emailMax) return false;
  if (/\s/.test(s)) return false;
  const parts = s.split('@');
  if (parts.length !== 2) return false;
  const [local = '', domain = ''] = parts;
  return local.length > 0 && domain.includes('.') && !domain.startsWith('.') && !domain.endsWith('.');
}

export function isTopicId(s: unknown): s is TopicId {
  return typeof s === 'string' && TOPICS.some((t) => t.id === s);
}

const isPlainObject = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);

const UTM_KEYS = ['source', 'medium', 'campaign', 'content', 'term'] as const;
const UTM_VALUE = /^[A-Za-z0-9._~+\- /:]+$/;
const PATH_VALUE = /^\/[A-Za-z0-9._~\-/%]*$/;
/** A longer raw referrer is dropped without being parsed. */
const RAW_REFERRER_MAX = 2000;

/** A string without control characters, trimmed; non-strings become ''. */
const cleanText = (v: unknown): string => (typeof v === 'string' ? v.replace(/\p{Cc}/gu, '').trim() : '');

/** Origin + pathname of an http(s) URL (no query, hash or credentials); otherwise ''. */
function cleanReferrer(v: unknown): string {
  if (typeof v === 'string' && v.length > RAW_REFERRER_MAX) return '';
  try {
    const url = new URL(cleanText(v));
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.origin + url.pathname : '';
  } catch {
    return '';
  }
}

/** A rooted path of URL path characters, without query or hash; otherwise ''. */
function cleanPath(v: unknown): string {
  const path = cleanText(v).split(/[?#]/)[0] ?? '';
  return PATH_VALUE.test(path) ? path : '';
}

/** Keep only known, well-formed, bounded attribution values; undefined when none survive. Never throws. */
export function sanitizeAttribution(raw: unknown): ContactAttribution | undefined {
  if (!isPlainObject(raw)) return undefined;
  const clean: ContactAttribution = {};
  for (const key of UTM_KEYS) {
    const value = cleanText(raw[key]);
    if (value.length <= ATTRIBUTION_LIMITS.utm && UTM_VALUE.test(value)) clean[key] = value;
  }
  const referrer = cleanReferrer(raw.referrer);
  if (referrer && referrer.length <= ATTRIBUTION_LIMITS.referrer) clean.referrer = referrer;
  const landingPath = cleanPath(raw.landingPath);
  if (landingPath && landingPath.length <= ATTRIBUTION_LIMITS.landingPath) clean.landingPath = landingPath;
  return Object.keys(clean).length > 0 ? clean : undefined;
}

/** Validate a contact submission. Never throws. */
export function validateContact(input: unknown): ValidationResult {
  if (!isPlainObject(input)) return { ok: false, errors: { form: 'invalid' } };
  const errors: ContactErrors = {};

  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (!name) errors.name = 'required';
  else if (name.length > LIMITS.nameMax) errors.name = 'too_long';

  const email = normalizeEmail(input.email);
  if (!email) errors.email = 'required';
  else if (email.length > LIMITS.emailMax) errors.email = 'too_long';
  else if (!isEmail(email)) errors.email = 'invalid';

  // Absent (undefined/null) or blank company is fine; any other non-string is a field error.
  const rawCompany = input.company;
  const company = typeof rawCompany === 'string' ? rawCompany.trim() : '';
  if (rawCompany !== undefined && rawCompany !== null && typeof rawCompany !== 'string') errors.company = 'invalid';
  else if (company.length > LIMITS.companyMax) errors.company = 'too_long';

  const topic = input.topic;
  if (!isTopicId(topic)) errors.topic = 'invalid';

  const message = typeof input.message === 'string' ? input.message.trim() : '';
  if (message.length < LIMITS.messageMin) errors.message = 'too_short';
  else if (message.length > LIMITS.messageMax) errors.message = 'too_long';

  if (Object.keys(errors).length > 0 || !isTopicId(topic)) return { ok: false, errors };
  const value: ContactInput = { name, email, topic, message };
  if (company) value.company = company;
  // Attribution is best-effort: bad values are dropped and never produce a field error.
  const attribution = sanitizeAttribution(input.attribution);
  if (attribution) value.attribution = attribution;
  return { ok: true, value };
}

/** True when the honeypot field holds a non-blank string. */
export function isHoneypotFilled(input: unknown): boolean {
  if (!isPlainObject(input)) return false;
  const v = input[HONEYPOT_FIELD];
  return typeof v === 'string' && v.trim().length > 0;
}

/** Parse a challenge answer: 1..answerMaxLength ASCII digits (string) or a matching non-negative integer; else null. */
export function parseChallengeAnswer(v: unknown): number | null {
  if (typeof v === 'string') {
    const t = v.trim();
    return /^[0-9]+$/.test(t) && t.length <= CHALLENGE_LIMITS.answerMaxLength ? Number.parseInt(t, 10) : null;
  }
  if (typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 && String(v).length <= CHALLENGE_LIMITS.answerMaxLength) {
    return v;
  }
  return null;
}

/** True for a plain object with a bounded non-empty question and token. */
export function isChallengeResponse(v: unknown): v is ChallengeResponse {
  if (!isPlainObject(v)) return false;
  const { question, token } = v;
  return (
    typeof question === 'string' &&
    question.length > 0 &&
    question.length <= CHALLENGE_LIMITS.questionMax &&
    typeof token === 'string' &&
    token.length > 0 &&
    token.length <= CHALLENGE_LIMITS.tokenMax
  );
}
