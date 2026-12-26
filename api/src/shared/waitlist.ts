// Shared waitlist contract: used by the signup form, the signup API, the admin API and the admin UI.
// Dependency-free apart from ./contract.js; no side effects, no environment or clock access.

import { isEmail, normalizeEmail, type FieldError } from './contract.js';

export { CHALLENGE_ANSWER_FIELD, CHALLENGE_TOKEN_FIELD, HONEYPOT_FIELD, type FieldError } from './contract.js';

export const ORG_TYPES = [
  { id: 'biz_1_50', label: 'Business (1–50 people)' },
  { id: 'biz_51_500', label: 'Business (51–500)' },
  { id: 'biz_500_plus', label: 'Business (500+)' },
  { id: 'ministry', label: 'Ministry or nonprofit' },
  { id: 'independent', label: 'Independent developer' },
] as const;

export const AGENT_STAGES = [
  { id: 'not_yet', label: 'Not using them yet' },
  { id: 'experimenting', label: 'Individuals experimenting' },
  { id: 'team_no_rules', label: 'Team uses them without shared rules' },
  { id: 'ci_production', label: 'Agents in CI or production' },
] as const;

export const TOOLS = [
  { id: 'claude_code', label: 'Claude Code' },
  { id: 'cursor', label: 'Cursor' },
  { id: 'copilot', label: 'GitHub Copilot' },
  { id: 'codex', label: 'OpenAI Codex' },
  { id: 'azure', label: 'Azure' },
  { id: 'other', label: 'Other' },
] as const;

export const HELP_OPTIONS = [
  { id: 'adoption_sprint', label: 'Adoption Sprint' },
  { id: 'team_support', label: 'Ongoing team support' },
  { id: 'workshop', label: 'Workshop or training' },
  { id: 'custom_fde', label: 'Custom FDE project' },
  { id: 'exploring', label: 'Just exploring' },
] as const;

export const START_OPTIONS = [
  { id: 'this_month', label: 'This month' },
  { id: 'this_quarter', label: 'This quarter' },
  { id: 'later', label: 'Later' },
] as const;

export const BUDGET_OPTIONS = [
  { id: 'under_2_5k', label: 'Under $2.5k' },
  { id: '2_5k_7_5k', label: '$2.5k–$7.5k' },
  { id: '7_5k_15k', label: '$7.5k–$15k' },
  { id: '15k_plus', label: '$15k+' },
  { id: 'not_sure', label: 'Not sure' },
] as const;

export const REF_SOURCES = [
  { id: 'readme', label: 'README' },
  { id: 'commercial', label: 'COMMERCIAL.md' },
  { id: 'plugin', label: 'Plugin listing' },
  { id: 'blog', label: 'Blog' },
  { id: 'email', label: 'Email' },
  { id: 'webinar', label: 'Webinar' },
  { id: 'signature', label: 'Email signature' },
] as const;

export type OrgTypeId = (typeof ORG_TYPES)[number]['id'];
export type AgentStageId = (typeof AGENT_STAGES)[number]['id'];
export type ToolId = (typeof TOOLS)[number]['id'];
export type HelpId = (typeof HELP_OPTIONS)[number]['id'];
export type StartId = (typeof START_OPTIONS)[number]['id'];
export type BudgetId = (typeof BUDGET_OPTIONS)[number]['id'];
export type RefSource = (typeof REF_SOURCES)[number]['id'];

export const WAITLIST_QUESTIONS = {
  orgType: 'What kind of organization are you?',
  agentStage: 'Where are you with AI coding agents today?',
  tools: 'Which tools does your team use?',
  help: 'What would help most?',
  goal: 'What do you want agents to deliver in the next 90 days?',
  start: 'When would you like to start?',
  budget: 'What budget range fits?',
} as const;

export const CONSENT_TEXT = 'I agree to be contacted by King David Consulting LLC about this waitlist.';

export const WAITLIST_LIMITS = {
  nameMax: 100,
  emailMax: 254,
  goalMax: 300,
  notesMax: 2000,
  utmMax: 100,
} as const;

export interface WaitlistSource {
  ref: RefSource | 'other' | '';
  utmSource: string;
  utmCampaign: string;
}

export interface WaitlistInput {
  name: string;
  email: string;
  orgType: OrgTypeId;
  agentStage: AgentStageId;
  tools: ToolId[];
  help: HelpId;
  goal: string;
  start: StartId | '';
  budget: BudgetId | '';
  consent: true;
  source: WaitlistSource;
}

export type WaitlistErrors = Partial<
  Record<
    'name' | 'email' | 'orgType' | 'agentStage' | 'tools' | 'help' | 'goal' | 'start' | 'budget' | 'consent' | 'form' | 'challenge',
    FieldError
  >
>;

export type WaitlistValidationResult = { ok: true; value: WaitlistInput } | { ok: false; errors: WaitlistErrors };

export const FREE_EMAIL_DOMAINS: readonly string[] = [
  'gmail.com',
  'googlemail.com',
  'outlook.com',
  'hotmail.com',
  'live.com',
  'msn.com',
  'yahoo.com',
  'icloud.com',
  'me.com',
  'aol.com',
  'proton.me',
  'protonmail.com',
  'gmx.com',
  'mail.com',
  'yandex.com',
];

export const WAITLIST_TIERS = ['hot', 'warm', 'cool'] as const;
export type WaitlistTier = (typeof WAITLIST_TIERS)[number];

export const WAITLIST_TAGS = ['ministry'] as const;
export type WaitlistTag = (typeof WAITLIST_TAGS)[number];

export const HOT_THRESHOLD = 7;
export const WARM_THRESHOLD = 4;

export const WAITLIST_STATUSES = ['new', 'contacted', 'call_booked', 'closed'] as const;
export type WaitlistStatus = (typeof WAITLIST_STATUSES)[number];

export const WAITLIST_STATUS_LABELS: Record<WaitlistStatus, string> = {
  new: 'New',
  contacted: 'Contacted',
  call_booked: 'Call booked',
  closed: 'Closed',
};

export const WAITLIST_OUTCOMES = ['pilot', 'retainer', 'not_now'] as const;
export type WaitlistOutcome = (typeof WAITLIST_OUTCOMES)[number];

export const WAITLIST_OUTCOME_LABELS: Record<WaitlistOutcome, string> = {
  pilot: 'Pilot',
  retainer: 'Retainer',
  not_now: 'Not now',
};

export interface WaitlistEntry extends Omit<WaitlistInput, 'consent'> {
  id: string;
  score: number;
  tier: WaitlistTier;
  tags: WaitlistTag[];
  status: WaitlistStatus;
  outcome: WaitlistOutcome | '';
  notes: string;
  /** ISO timestamp. */
  consentAt: string;
  /** ISO timestamp. */
  createdAt: string;
  /** ISO timestamp. */
  updatedAt: string;
  submissions: number;
  /** Outreach lead id once copied; '' until then. */
  promotedLeadId: string;
}

export interface WaitlistUpdate {
  status?: WaitlistStatus;
  outcome?: WaitlistOutcome | '';
  notes?: string;
}

export type WaitlistUpdateResult = { ok: true; value: WaitlistUpdate } | { ok: false; errors: Record<string, string> };

export const WAITLIST_ENDPOINT = '/api/waitlist';

export const WAITLIST_FUNCTION_ROUTES = {
  signup: 'waitlist',
  entries: 'outreach/waitlist',
  entry: 'outreach/waitlist/{id}',
  promote: 'outreach/waitlist/{id}/promote',
} as const;

/** Methods served by the single `entry` route. */
export const WAITLIST_ENTRY_METHODS = ['PATCH', 'DELETE'] as const;

/** Browser-side URLs for the admin routes above; ids are URI-encoded. */
export const WAITLIST_ADMIN_ENDPOINTS = {
  entries: '/api/outreach/waitlist',
  entry: (id: string): string => `/api/outreach/waitlist/${encodeURIComponent(id)}`,
  entryMethods: WAITLIST_ENTRY_METHODS,
  promote: (id: string): string => `/api/outreach/waitlist/${encodeURIComponent(id)}/promote`,
} as const;

export type WaitlistApiResponse = { ok: true } | { ok: false; error: 'invalid' | 'rate_limited' | 'server'; fields?: WaitlistErrors };

export interface WaitlistListResponse {
  entries: WaitlistEntry[];
}

export interface WaitlistEntryResponse {
  entry: WaitlistEntry;
}

/** 200 body of DELETE on the entry route. */
export type WaitlistDeleteResponse = { ok: true };

export interface WaitlistPromoteResponse {
  entry: WaitlistEntry;
  leadId: string;
  created: boolean;
}

/** The label for an option id, or the id itself when unknown. */
export function optionLabel(list: readonly { id: string; label: string }[], id: string): string {
  return list.find((o) => o.id === id)?.label ?? id;
}

const isPlainObject = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);

const isOptionId = <T extends string>(list: readonly { id: T }[], v: unknown): v is T => list.some((o) => o.id === v);

const isOneOf = <T extends string>(list: readonly T[], v: unknown): v is T => list.some((item) => item === v);

const isAbsent = (v: unknown): boolean => v === undefined || v === null || v === '';

const trimmed = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

const cleanUtm = (v: unknown): string =>
  typeof v === 'string'
    ? v
        .replace(/\p{Cc}/gu, '')
        .trim()
        .slice(0, WAITLIST_LIMITS.utmMax)
    : '';

function readSource(raw: Record<string, unknown>): WaitlistSource {
  const ref = trimmed(raw.ref).toLowerCase();
  return {
    ref: ref === '' ? '' : isOptionId(REF_SOURCES, ref) ? ref : 'other',
    utmSource: cleanUtm(raw.utmSource),
    utmCampaign: cleanUtm(raw.utmCampaign),
  };
}

/** Validate a waitlist submission. Never throws. */
export function validateWaitlist(raw: unknown): WaitlistValidationResult {
  if (!isPlainObject(raw)) return { ok: false, errors: { form: 'invalid' } };
  const errors: WaitlistErrors = {};

  const name = trimmed(raw.name);
  if (!name) errors.name = 'required';
  else if (name.length > WAITLIST_LIMITS.nameMax) errors.name = 'too_long';

  const email = normalizeEmail(raw.email);
  if (!email) errors.email = 'required';
  else if (email.length > WAITLIST_LIMITS.emailMax) errors.email = 'too_long';
  else if (!isEmail(email)) errors.email = 'invalid';

  const { orgType, agentStage, help } = raw;
  if (!isOptionId(ORG_TYPES, orgType)) errors.orgType = isAbsent(orgType) ? 'required' : 'invalid';
  if (!isOptionId(AGENT_STAGES, agentStage)) errors.agentStage = isAbsent(agentStage) ? 'required' : 'invalid';
  if (!isOptionId(HELP_OPTIONS, help)) errors.help = isAbsent(help) ? 'required' : 'invalid';

  const rawTools: unknown = raw.tools;
  const picked: unknown[] = Array.isArray(rawTools) ? rawTools : [];
  // Filtering the option list dedupes and keeps list order.
  const tools: ToolId[] = TOOLS.map((t) => t.id).filter((id) => picked.includes(id));
  if (isAbsent(rawTools) || (Array.isArray(rawTools) && picked.length === 0)) errors.tools = 'required';
  else if (!Array.isArray(rawTools) || !picked.every((v) => isOptionId(TOOLS, v))) errors.tools = 'invalid';

  const goal = trimmed(raw.goal);
  if (!goal) errors.goal = 'required';
  else if (goal.length > WAITLIST_LIMITS.goalMax) errors.goal = 'too_long';

  const start = isOptionId(START_OPTIONS, raw.start) ? raw.start : '';
  if (!start && !isAbsent(raw.start)) errors.start = 'invalid';

  const budget = isOptionId(BUDGET_OPTIONS, raw.budget) ? raw.budget : '';
  if (!budget && !isAbsent(raw.budget)) errors.budget = 'invalid';

  const { consent } = raw;
  if (consent !== true && consent !== 'true' && consent !== 'on') errors.consent = 'required';

  if (
    Object.keys(errors).length > 0 ||
    !isOptionId(ORG_TYPES, orgType) ||
    !isOptionId(AGENT_STAGES, agentStage) ||
    !isOptionId(HELP_OPTIONS, help)
  ) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    value: { name, email, orgType, agentStage, tools, help, goal, start, budget, consent: true, source: readSource(raw) },
  };
}

/** True for a valid email whose domain is not a free mail provider. */
export function isWorkEmail(email: string): boolean {
  const normalized = normalizeEmail(email);
  const domain = normalized.slice(normalized.lastIndexOf('@') + 1);
  return isEmail(normalized) && !FREE_EMAIL_DOMAINS.includes(domain);
}

const ORG_POINTS: Record<OrgTypeId, number> = { biz_1_50: 2, biz_51_500: 3, biz_500_plus: 3, ministry: 1, independent: 0 };
const STAGE_POINTS: Record<AgentStageId, number> = { not_yet: 0, experimenting: 1, team_no_rules: 3, ci_production: 3 };
const HELP_POINTS: Record<HelpId, number> = { adoption_sprint: 2, team_support: 2, workshop: 0, custom_fde: 2, exploring: 0 };
const START_POINTS: Record<StartId, number> = { this_month: 2, this_quarter: 2, later: 0 };

export function tierFor(score: number): WaitlistTier {
  if (score >= HOT_THRESHOLD) return 'hot';
  return score >= WARM_THRESHOLD ? 'warm' : 'cool';
}

/** Score a lead. Budget is never scored. */
export function scoreWaitlist(input: Pick<WaitlistInput, 'email' | 'orgType' | 'agentStage' | 'tools' | 'help' | 'start'>): {
  score: number;
  tier: WaitlistTier;
  tags: WaitlistTag[];
} {
  const score =
    ORG_POINTS[input.orgType] +
    STAGE_POINTS[input.agentStage] +
    (input.tools.includes('azure') ? 1 : 0) +
    HELP_POINTS[input.help] +
    (input.start ? START_POINTS[input.start] : 0) +
    (isWorkEmail(input.email) ? 1 : 0);
  return { score, tier: tierFor(score), tags: input.orgType === 'ministry' ? ['ministry'] : [] };
}

/** Validate an admin update. Absent keys stay absent (no change). */
export function validateWaitlistUpdate(raw: unknown): WaitlistUpdateResult {
  if (!isPlainObject(raw)) return { ok: false, errors: { form: 'invalid' } };
  const { status, outcome, notes } = raw;
  if (status === undefined && outcome === undefined && notes === undefined) return { ok: false, errors: { form: 'required' } };

  const errors: Record<string, string> = {};
  const value: WaitlistUpdate = {};

  if (status !== undefined) {
    if (isOneOf(WAITLIST_STATUSES, status)) value.status = status;
    else errors.status = 'invalid';
  }
  if (outcome !== undefined) {
    if (outcome === '' || isOneOf(WAITLIST_OUTCOMES, outcome)) value.outcome = outcome;
    else errors.outcome = 'invalid';
  }
  if (notes !== undefined) {
    if (typeof notes !== 'string') errors.notes = 'invalid';
    else if (notes.trim().length > WAITLIST_LIMITS.notesMax) errors.notes = 'too_long';
    else value.notes = notes.trim();
  }

  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, value };
}
