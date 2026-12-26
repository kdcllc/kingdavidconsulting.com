import { describe, expect, it } from 'vitest';
import {
  AGENT_STAGES,
  BUDGET_OPTIONS,
  CONSENT_TEXT,
  FREE_EMAIL_DOMAINS,
  HELP_OPTIONS,
  HOT_THRESHOLD,
  ORG_TYPES,
  REF_SOURCES,
  START_OPTIONS,
  TOOLS,
  WAITLIST_ADMIN_ENDPOINTS,
  WAITLIST_ENDPOINT,
  WAITLIST_ENTRY_METHODS,
  WAITLIST_FUNCTION_ROUTES,
  WAITLIST_OUTCOME_LABELS,
  WAITLIST_QUESTIONS,
  WAITLIST_STATUS_LABELS,
  WARM_THRESHOLD,
  isWorkEmail,
  optionLabel,
  scoreWaitlist,
  tierFor,
  validateWaitlist,
  validateWaitlistUpdate,
  type WaitlistInput,
  type WaitlistDeleteResponse,
} from './waitlist.js';

type ScoreInput = Parameters<typeof scoreWaitlist>[0];

// Scores zero, so each scoring test shows exactly one row's points.
const ZERO: ScoreInput = {
  email: 'a@gmail.com',
  orgType: 'independent',
  agentStage: 'not_yet',
  tools: ['other'],
  help: 'exploring',
  start: '',
};

const points = (patch: Partial<ScoreInput>): number => scoreWaitlist({ ...ZERO, ...patch }).score;

const RAW = {
  name: 'Ada Lovelace',
  email: 'ada@example.org',
  orgType: 'biz_1_50',
  agentStage: 'experimenting',
  tools: ['cursor'],
  help: 'workshop',
  goal: 'Ship faster',
  start: 'later',
  budget: 'not_sure',
  consent: true,
};

const valueOf = (patch: Record<string, unknown> = {}): WaitlistInput => {
  const result = validateWaitlist({ ...RAW, ...patch });
  if (!result.ok) throw new Error(`expected ok, got ${JSON.stringify(result.errors)}`);
  return result.value;
};

const errorsOf = (patch: Record<string, unknown>): unknown => {
  const result = validateWaitlist({ ...RAW, ...patch });
  return result.ok ? {} : result.errors;
};

describe('scoreWaitlist', () => {
  it('scores zero with no signals', () => {
    expect(scoreWaitlist(ZERO)).toEqual({ score: 0, tier: 'cool', tags: [] });
  });

  it('adds 3 for a business of 51-500 or 500+', () => {
    expect(points({ orgType: 'biz_51_500' })).toBe(3);
    expect(points({ orgType: 'biz_500_plus' })).toBe(3);
  });

  it('adds 2 for a business of 1-50', () => {
    expect(points({ orgType: 'biz_1_50' })).toBe(2);
  });

  it('adds 1 and the ministry tag for a ministry or nonprofit', () => {
    expect(scoreWaitlist({ ...ZERO, orgType: 'ministry' })).toEqual({ score: 1, tier: 'cool', tags: ['ministry'] });
  });

  it('adds 3 for a team without shared rules or agents in CI/production', () => {
    expect(points({ agentStage: 'team_no_rules' })).toBe(3);
    expect(points({ agentStage: 'ci_production' })).toBe(3);
  });

  it('adds 1 for individuals experimenting', () => {
    expect(points({ agentStage: 'experimenting' })).toBe(1);
  });

  it('adds 1 when tools include Azure', () => {
    expect(points({ tools: ['cursor', 'azure'] })).toBe(1);
  });

  it('adds 2 for adoption sprint, team support or custom FDE, and nothing for a workshop', () => {
    expect(points({ help: 'adoption_sprint' })).toBe(2);
    expect(points({ help: 'team_support' })).toBe(2);
    expect(points({ help: 'custom_fde' })).toBe(2);
    expect(points({ help: 'workshop' })).toBe(0);
  });

  it('adds 2 for a start this month or this quarter, and nothing for later', () => {
    expect(points({ start: 'this_month' })).toBe(2);
    expect(points({ start: 'this_quarter' })).toBe(2);
    expect(points({ start: 'later' })).toBe(0);
  });

  it('adds 1 for a work email', () => {
    expect(points({ email: 'a@contoso.com' })).toBe(1);
  });

  it('never scores budget', () => {
    const input = { ...ZERO, budget: '15k_plus' };
    expect(scoreWaitlist(input).score).toBe(0);
  });

  it('reaches a maximum of 12', () => {
    expect(
      scoreWaitlist({
        email: 'a@contoso.com',
        orgType: 'biz_500_plus',
        agentStage: 'ci_production',
        tools: ['azure'],
        help: 'custom_fde',
        start: 'this_month',
      }),
    ).toEqual({ score: 12, tier: 'hot', tags: [] });
  });

  it('gives a cool score to a light lead', () => {
    expect(scoreWaitlist({ ...ZERO, orgType: 'biz_1_50', agentStage: 'experimenting' })).toEqual({ score: 3, tier: 'cool', tags: [] });
  });
});

describe('tierFor', () => {
  it('splits at 3/4 and 6/7', () => {
    expect([3, 4, 6, 7].map(tierFor)).toEqual(['cool', 'warm', 'warm', 'hot']);
    expect([WARM_THRESHOLD, HOT_THRESHOLD]).toEqual([4, 7]);
  });
});

describe('validateWaitlist', () => {
  it('accepts a full submission', () => {
    expect(validateWaitlist(RAW)).toEqual({
      ok: true,
      value: { ...RAW, source: { ref: '', utmSource: '', utmCampaign: '' } },
    });
  });

  it.each([null, undefined, 'x', 3, []])('rejects the non-object %j', (raw) => {
    expect(validateWaitlist(raw)).toEqual({ ok: false, errors: { form: 'invalid' } });
  });

  it('trims the name and bounds it at 100', () => {
    expect(valueOf({ name: `  ${'n'.repeat(100)}  ` }).name).toBe('n'.repeat(100));
    expect(errorsOf({ name: 'n'.repeat(101) })).toEqual({ name: 'too_long' });
    expect(errorsOf({ name: '   ' })).toEqual({ name: 'required' });
  });

  it('normalizes and checks the email', () => {
    expect(valueOf({ email: '  Ada@Example.ORG ' }).email).toBe('ada@example.org');
    const atLimit = `${'a'.repeat(249)}@b.co`;
    expect(atLimit).toHaveLength(254);
    expect(valueOf({ email: atLimit }).email).toBe(atLimit);
    expect(errorsOf({ email: `a${atLimit}` })).toEqual({ email: 'too_long' });
    expect(errorsOf({ email: 'nope' })).toEqual({ email: 'invalid' });
    expect(errorsOf({ email: undefined })).toEqual({ email: 'required' });
  });

  it.each(['orgType', 'agentStage', 'help'])('requires a known %s', (field) => {
    expect(validateWaitlist(RAW).ok).toBe(true);
    expect(errorsOf({ [field]: undefined })).toEqual({ [field]: 'required' });
    expect(errorsOf({ [field]: '' })).toEqual({ [field]: 'required' });
    expect(errorsOf({ [field]: 'bogus' })).toEqual({ [field]: 'invalid' });
  });

  it('dedupes tools in list order', () => {
    expect(valueOf({ tools: ['azure', 'claude_code', 'azure'] }).tools).toEqual(['claude_code', 'azure']);
  });

  it('rejects empty, missing or unknown tools', () => {
    expect(errorsOf({ tools: [] })).toEqual({ tools: 'required' });
    expect(errorsOf({ tools: undefined })).toEqual({ tools: 'required' });
    expect(errorsOf({ tools: ['cursor', 'vim'] })).toEqual({ tools: 'invalid' });
    expect(errorsOf({ tools: 'cursor' })).toEqual({ tools: 'invalid' });
  });

  it('trims the goal and bounds it at 300', () => {
    expect(valueOf({ goal: ` ${'g'.repeat(300)} ` }).goal).toBe('g'.repeat(300));
    expect(errorsOf({ goal: 'g'.repeat(301) })).toEqual({ goal: 'too_long' });
    expect(errorsOf({ goal: ' ' })).toEqual({ goal: 'required' });
  });

  it.each(['start', 'budget'] as const)('treats %s as optional but checked', (field) => {
    expect(valueOf()[field]).toBe(RAW[field]);
    expect(valueOf({ [field]: undefined })[field]).toBe('');
    expect(valueOf({ [field]: '' })[field]).toBe('');
    expect(errorsOf({ [field]: 'bogus' })).toEqual({ [field]: 'invalid' });
  });

  it.each([true, 'true', 'on'])('accepts consent %j', (consent) => {
    expect(valueOf({ consent }).consent).toBe(true);
  });

  it.each([false, 'false', 'yes', 1, undefined])('rejects consent %j', (consent) => {
    expect(errorsOf({ consent })).toEqual({ consent: 'required' });
  });

  it('maps ref to known, other or empty', () => {
    expect(valueOf({ ref: '  ReadMe ' }).source.ref).toBe('readme');
    expect(valueOf({ ref: 'twitter' }).source.ref).toBe('other');
    expect(valueOf({ ref: '  ' }).source.ref).toBe('');
    expect(valueOf().source.ref).toBe('');
  });

  it('strips control characters from UTM values and truncates them to 100', () => {
    const { source } = valueOf({ utmSource: ' \u0000g\th\r\n\u007f ', utmCampaign: 'c'.repeat(101) });
    expect(source.utmSource).toBe('gh');
    expect(source.utmCampaign).toBe('c'.repeat(100));
  });

  it('never errors on a bad source', () => {
    expect(valueOf({ ref: 5, utmSource: {}, utmCampaign: null }).source).toEqual({ ref: '', utmSource: '', utmCampaign: '' });
  });
});

describe('isWorkEmail', () => {
  it('is true for a company domain', () => {
    expect(isWorkEmail('a@contoso.com')).toBe(true);
  });

  it('is false for every free domain, ignoring case', () => {
    expect(FREE_EMAIL_DOMAINS).toHaveLength(15);
    for (const domain of FREE_EMAIL_DOMAINS) expect(isWorkEmail(`a@${domain}`)).toBe(false);
    expect(isWorkEmail(' A@GMail.COM ')).toBe(false);
  });

  it('is false for anything that is not a valid email', () => {
    for (const s of ['nope', '', 'a@', '@acme.com', 'a@acme', 'a b@acme.com']) expect(isWorkEmail(s)).toBe(false);
    expect(isWorkEmail('ceo@acme.com')).toBe(true);
  });
});

describe('validateWaitlistUpdate', () => {
  it('keeps only the keys that were sent', () => {
    expect(validateWaitlistUpdate({ status: 'call_booked' })).toStrictEqual({ ok: true, value: { status: 'call_booked' } });
    expect(validateWaitlistUpdate({ outcome: '' })).toStrictEqual({ ok: true, value: { outcome: '' } });
    expect(validateWaitlistUpdate({ outcome: 'not_now', notes: ' hi ' })).toStrictEqual({
      ok: true,
      value: { outcome: 'not_now', notes: 'hi' },
    });
  });

  it('rejects unknown status and outcome', () => {
    expect(validateWaitlistUpdate({ status: 'bogus', outcome: 'bogus' })).toEqual({
      ok: false,
      errors: { status: 'invalid', outcome: 'invalid' },
    });
  });

  it('bounds notes at 2000', () => {
    expect(validateWaitlistUpdate({ notes: 'n'.repeat(2000) }).ok).toBe(true);
    expect(validateWaitlistUpdate({ notes: 'n'.repeat(2001) })).toEqual({ ok: false, errors: { notes: 'too_long' } });
    expect(validateWaitlistUpdate({ notes: 5 })).toEqual({ ok: false, errors: { notes: 'invalid' } });
  });

  it('rejects a non-object and an empty update', () => {
    expect(validateWaitlistUpdate(null)).toEqual({ ok: false, errors: { form: 'invalid' } });
    expect(validateWaitlistUpdate({ other: 1 })).toEqual({ ok: false, errors: { form: 'required' } });
  });
});

describe('constants', () => {
  it('has the option ids and labels', () => {
    const ids = (list: readonly { id: string }[]) => list.map((o) => o.id);
    expect(ids(ORG_TYPES)).toEqual(['biz_1_50', 'biz_51_500', 'biz_500_plus', 'ministry', 'independent']);
    expect(ids(AGENT_STAGES)).toEqual(['not_yet', 'experimenting', 'team_no_rules', 'ci_production']);
    expect(ids(TOOLS)).toEqual(['claude_code', 'cursor', 'copilot', 'codex', 'azure', 'other']);
    expect(ids(HELP_OPTIONS)).toEqual(['adoption_sprint', 'team_support', 'workshop', 'custom_fde', 'exploring']);
    expect(ids(START_OPTIONS)).toEqual(['this_month', 'this_quarter', 'later']);
    expect(ids(BUDGET_OPTIONS)).toEqual(['under_2_5k', '2_5k_7_5k', '7_5k_15k', '15k_plus', 'not_sure']);
    expect(ids(REF_SOURCES)).toEqual(['readme', 'commercial', 'plugin', 'blog', 'email', 'webinar', 'signature']);
    expect(optionLabel(BUDGET_OPTIONS, '2_5k_7_5k')).toBe('$2.5k–$7.5k');
    expect(optionLabel(ORG_TYPES, 'mystery')).toBe('mystery');
  });

  it('has the question and consent wording', () => {
    expect(WAITLIST_QUESTIONS.goal).toBe('What do you want agents to deliver in the next 90 days?');
    expect(CONSENT_TEXT).toBe('I agree to be contacted by King David Consulting LLC about this waitlist.');
  });

  it('encodes ids in admin endpoints', () => {
    expect(WAITLIST_ADMIN_ENDPOINTS.entry('a/b c')).toBe('/api/outreach/waitlist/a%2Fb%20c');
    expect(WAITLIST_ADMIN_ENDPOINTS.promote('a/b')).toBe('/api/outreach/waitlist/a%2Fb/promote');
    expect(WAITLIST_FUNCTION_ROUTES.signup).toBe('waitlist');
  });
});

describe('admin delete of one entry', () => {
  it('declares PATCH and DELETE on the existing entry route', () => {
    expect(WAITLIST_ENTRY_METHODS).toEqual(['PATCH', 'DELETE']);
    expect(WAITLIST_ADMIN_ENDPOINTS.entryMethods).toBe(WAITLIST_ENTRY_METHODS);
    expect(WAITLIST_FUNCTION_ROUTES).toEqual({
      signup: 'waitlist',
      entries: 'outreach/waitlist',
      entry: 'outreach/waitlist/{id}',
      promote: 'outreach/waitlist/{id}/promote',
    });
  });

  it('types the 200 body', () => {
    const body: WaitlistDeleteResponse = { ok: true };
    expect(body).toEqual({ ok: true });
  });
});

describe('pinned wording', () => {
  const labels = (list: readonly { label: string }[]) => list.map((o) => o.label);

  it('pins every option label', () => {
    expect(labels(ORG_TYPES)).toEqual([
      'Business (1–50 people)',
      'Business (51–500)',
      'Business (500+)',
      'Ministry or nonprofit',
      'Independent developer',
    ]);
    expect(labels(AGENT_STAGES)).toEqual([
      'Not using them yet',
      'Individuals experimenting',
      'Team uses them without shared rules',
      'Agents in CI or production',
    ]);
    expect(labels(TOOLS)).toEqual(['Claude Code', 'Cursor', 'GitHub Copilot', 'OpenAI Codex', 'Azure', 'Other']);
    expect(labels(HELP_OPTIONS)).toEqual([
      'Adoption Sprint',
      'Ongoing team support',
      'Workshop or training',
      'Custom FDE project',
      'Just exploring',
    ]);
    expect(labels(START_OPTIONS)).toEqual(['This month', 'This quarter', 'Later']);
    expect(labels(BUDGET_OPTIONS)).toEqual(['Under $2.5k', '$2.5k–$7.5k', '$7.5k–$15k', '$15k+', 'Not sure']);
    expect(labels(REF_SOURCES)).toEqual(['README', 'COMMERCIAL.md', 'Plugin listing', 'Blog', 'Email', 'Webinar', 'Email signature']);
  });

  it('pins every question', () => {
    expect(WAITLIST_QUESTIONS).toEqual({
      orgType: 'What kind of organization are you?',
      agentStage: 'Where are you with AI coding agents today?',
      tools: 'Which tools does your team use?',
      help: 'What would help most?',
      goal: 'What do you want agents to deliver in the next 90 days?',
      start: 'When would you like to start?',
      budget: 'What budget range fits?',
    });
    expect(CONSENT_TEXT).toBe('I agree to be contacted by King David Consulting LLC about this waitlist.');
  });

  it('pins the status and outcome labels and the signup endpoint', () => {
    expect(WAITLIST_STATUS_LABELS).toEqual({ new: 'New', contacted: 'Contacted', call_booked: 'Call booked', closed: 'Closed' });
    expect(WAITLIST_OUTCOME_LABELS).toEqual({ pilot: 'Pilot', retainer: 'Retainer', not_now: 'Not now' });
    expect(WAITLIST_ENDPOINT).toBe('/api/waitlist');
  });
});
