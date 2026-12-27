import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  ACTIVITY_KINDS,
  ACTIVITY_LIMITS,
  CONTACT_KINDS,
  CSV_HEADER_ALIASES,
  DEFAULT_LEAD_STATUS,
  DEFAULT_LEAD_TYPE,
  IMPORT_MAX_BYTES,
  IMPORT_MAX_ROWS,
  LEAD_LIMITS,
  LEAD_STATUSES,
  LEAD_STATUS_LABELS,
  LEAD_TYPES,
  OUTREACH_ENDPOINTS,
  OUTREACH_FUNCTION_ROUTES,
  isFollowUpDue,
  isIsoDate,
  normalizeStatus,
  normalizeType,
  normalizeWebsite,
  validateActivity,
  validateLead,
  type LeadInput,
  type OutreachFieldError,
  type OutreachFieldErrors,
} from './outreach.js';

const LEAD_KEYS: (keyof LeadInput)[] = [
  'organization',
  'type',
  'contactName',
  'email',
  'website',
  'country',
  'status',
  'notes',
  'lastContactedAt',
  'nextFollowUpAt',
  'source',
];

describe('constants', () => {
  it('lists types, statuses and activity kinds', () => {
    expect(LEAD_TYPES).toEqual(['ministry', 'business', 'nonprofit', 'partner']);
    expect(DEFAULT_LEAD_TYPE).toBe('business');
    expect(LEAD_STATUSES).toEqual(['new', 'contacted', 'replied', 'meeting', 'proposal', 'won', 'lost', 'do_not_contact']);
    expect(DEFAULT_LEAD_STATUS).toBe('new');
    expect(Object.keys(LEAD_STATUS_LABELS)).toEqual([...LEAD_STATUSES]);
    expect(LEAD_STATUS_LABELS.do_not_contact).toBe('Do not contact');
    expect(ACTIVITY_KINDS).toEqual(['email', 'call', 'meeting', 'note']);
    expect(CONTACT_KINDS).toEqual(['email', 'call', 'meeting']);
  });
  it('exposes limits', () => {
    expect(LEAD_LIMITS).toEqual({
      organization: 200,
      contactName: 120,
      email: 254,
      website: 300,
      country: 80,
      notes: 4000,
      source: 120,
    });
    expect(ACTIVITY_LIMITS).toEqual({ summary: 2000 });
    expect(IMPORT_MAX_ROWS).toBe(50);
    expect(IMPORT_MAX_BYTES).toBe(24 * 1024);
  });
});

describe('validateLead', () => {
  it('accepts a valid lead and normalizes it (trim, lowercase email, defaults)', () => {
    const r = validateLead({
      organization: '  Beth Shalom  ',
      contactName: ' Ruth ',
      email: '  Ruth@Example.ORG ',
      website: ' https://bethshalom.org/about ',
      country: ' Israel ',
      notes: ' met at conference ',
      source: ' spreadsheet ',
      lastContactedAt: ' 2026-11-30 ',
      nextFollowUpAt: '2026-12-15',
      extra: 'ignored',
    });
    expect(r).toEqual({
      ok: true,
      value: {
        organization: 'Beth Shalom',
        type: 'business',
        contactName: 'Ruth',
        email: 'ruth@example.org',
        website: 'https://bethshalom.org/about',
        country: 'Israel',
        status: 'new',
        notes: 'met at conference',
        lastContactedAt: '2026-11-30',
        nextFollowUpAt: '2026-12-15',
        source: 'spreadsheet',
      },
    });
  });
  it('fills absent optional fields with empty strings', () => {
    const r = validateLead({ organization: 'Acme', email: null, website: '' });
    expect(r).toEqual({
      ok: true,
      value: {
        organization: 'Acme',
        type: 'business',
        contactName: '',
        email: '',
        website: '',
        country: '',
        status: 'new',
        notes: '',
        lastContactedAt: '',
        nextFollowUpAt: '',
        source: '',
      },
    });
  });
  it('keeps explicit type/status and accepts their labels in any case', () => {
    const a = validateLead({ organization: 'A', type: 'ministry', status: 'replied' });
    expect(a.ok && [a.value.type, a.value.status]).toEqual(['ministry', 'replied']);
    const b = validateLead({ organization: 'A', type: ' Nonprofit ', status: 'Do not contact' });
    expect(b.ok && [b.value.type, b.value.status]).toEqual(['nonprofit', 'do_not_contact']);
  });
  it('rejects non-objects', () => {
    for (const x of [null, undefined, 'x', 3, [], true]) {
      expect(validateLead(x)).toEqual({ ok: false, errors: { form: 'invalid' } });
    }
  });
  it('requires organization', () => {
    expect(validateLead({})).toEqual({ ok: false, errors: { organization: 'required' } });
    expect(validateLead({ organization: '   ' })).toEqual({ ok: false, errors: { organization: 'required' } });
  });
  it('reports a field error for bad email, website, date, type, status and over-limit notes', () => {
    const r = validateLead({
      organization: 'A',
      email: 'not-an-email',
      website: 'ftp://x.org',
      lastContactedAt: '2026-02-30',
      nextFollowUpAt: '12/01/2026',
      type: 'church',
      status: 'archived',
      notes: 'n'.repeat(4001),
    });
    expect(r).toEqual({
      ok: false,
      errors: {
        email: 'invalid',
        website: 'invalid',
        lastContactedAt: 'invalid',
        nextFollowUpAt: 'invalid',
        type: 'invalid',
        status: 'invalid',
        notes: 'too_long',
      },
    });
  });
  it('applies every length limit and accepts the boundary', () => {
    const over = validateLead({
      organization: 'o'.repeat(201),
      contactName: 'c'.repeat(121),
      email: 'a'.repeat(250) + '@b.com',
      website: 'https://example.org/' + 'p'.repeat(300),
      country: 'c'.repeat(81),
      notes: 'n'.repeat(4001),
      source: 's'.repeat(121),
    });
    expect(over).toEqual({
      ok: false,
      errors: {
        organization: 'too_long',
        contactName: 'too_long',
        email: 'too_long',
        website: 'too_long',
        country: 'too_long',
        notes: 'too_long',
        source: 'too_long',
      },
    });
    const atLimit = validateLead({
      organization: 'o'.repeat(200),
      contactName: 'c'.repeat(120),
      email: 'a'.repeat(248) + '@b.com',
      website: 'https://example.org/' + 'p'.repeat(280),
      country: 'c'.repeat(80),
      notes: 'n'.repeat(4000),
      source: 's'.repeat(120),
    });
    expect(atLimit.ok).toBe(true);
  });
  it('rejects non-string field values', () => {
    const r = validateLead({ organization: 42, email: 1, website: {}, type: 2, status: [], notes: true, nextFollowUpAt: 20261201 });
    expect(r).toEqual({
      ok: false,
      errors: {
        organization: 'invalid',
        email: 'invalid',
        website: 'invalid',
        type: 'invalid',
        status: 'invalid',
        notes: 'invalid',
        nextFollowUpAt: 'invalid',
      },
    });
  });
  it('normalizes a bare-domain website to https and rejects non-http schemes', () => {
    const ok = (website: string) => {
      const r = validateLead({ organization: 'A', website });
      return r.ok ? r.value.website : r.errors;
    };
    expect(ok('example.org')).toBe('https://example.org');
    expect(ok('www.example.org/path?q=1')).toBe('https://www.example.org/path?q=1');
    expect(ok('http://example.org')).toBe('http://example.org');
    expect(ok('HTTPS://Example.org')).toBe('HTTPS://Example.org');
    expect(ok('ftp://x')).toEqual({ website: 'invalid' });
    for (const bad of [
      'ftp://x.org',
      'javascript:alert(1)',
      'mailto:a@b.org',
      'localhost',
      'https://',
      'exa mple.org',
      'https://user@example.org',
    ]) {
      expect(ok(bad)).toEqual({ website: 'invalid' });
    }
  });
  it('validates dates as real calendar dates', () => {
    expect(validateLead({ organization: 'A', nextFollowUpAt: '2028-02-29' }).ok).toBe(true);
    for (const bad of ['2027-02-29', '2026-13-01', '2026-00-10', '2026-04-31', '2026-1-1', '2026-12-12T00:00:00Z']) {
      expect(validateLead({ organization: 'A', lastContactedAt: bad })).toEqual({ ok: false, errors: { lastContactedAt: 'invalid' } });
    }
  });
});

describe('isIsoDate / normalizeWebsite', () => {
  it('checks dates', () => {
    expect(isIsoDate('2026-12-12')).toBe(true);
    expect(isIsoDate('2000-02-29')).toBe(true);
    expect(isIsoDate('1900-02-29')).toBe(false);
    expect(isIsoDate('2026-12-32')).toBe(false);
    expect(isIsoDate(20261212)).toBe(false);
    expect(isIsoDate('')).toBe(false);
  });
  it('normalizes websites', () => {
    expect(normalizeWebsite('')).toBe('');
    expect(normalizeWebsite('  ')).toBe('');
    expect(normalizeWebsite('example.org')).toBe('https://example.org');
    expect(normalizeWebsite('example.org:8080/x')).toBe('https://example.org:8080/x');
    expect(normalizeWebsite('ftp://x')).toBeUndefined();
  });
});

describe('validateActivity', () => {
  it('accepts a valid entry and trims it', () => {
    expect(validateActivity({ kind: 'email', date: ' 2026-12-01 ', summary: '  Sent intro  ' })).toEqual({
      ok: true,
      value: { kind: 'email', date: '2026-12-01', summary: 'Sent intro' },
    });
    expect(validateActivity({ kind: 'Note', date: '2026-12-01' })).toEqual({
      ok: true,
      value: { kind: 'note', date: '2026-12-01', summary: '' },
    });
  });
  it('accepts a summary of exactly 2000 characters', () => {
    expect(validateActivity({ kind: 'call', date: '2026-12-01', summary: 's'.repeat(2000) }).ok).toBe(true);
  });
  it('rejects an unknown kind, a missing or invalid date, and an over-limit summary', () => {
    expect(validateActivity({ kind: 'fax', date: '2026-12-01' })).toEqual({ ok: false, errors: { kind: 'invalid' } });
    expect(validateActivity({ kind: 'call' })).toEqual({ ok: false, errors: { date: 'required' } });
    expect(validateActivity({ kind: 'call', date: '2026-02-30' })).toEqual({ ok: false, errors: { date: 'invalid' } });
    expect(validateActivity({ kind: 'call', date: 5 })).toEqual({ ok: false, errors: { date: 'invalid' } });
    expect(validateActivity({ kind: 'call', date: '2026-12-01', summary: 's'.repeat(2001) })).toEqual({
      ok: false,
      errors: { summary: 'too_long' },
    });
    expect(validateActivity({})).toEqual({ ok: false, errors: { kind: 'required', date: 'required' } });
    expect(validateActivity({ kind: 1, date: '2026-12-01', summary: 2 })).toEqual({
      ok: false,
      errors: { kind: 'invalid', summary: 'invalid' },
    });
  });
  it('rejects non-objects', () => {
    for (const x of [null, undefined, 'x', 3, []]) {
      expect(validateActivity(x)).toEqual({ ok: false, errors: { form: 'invalid' } });
    }
  });
});

describe('isFollowUpDue', () => {
  const today = '2026-12-12';
  it('is true for past or today dates on open leads', () => {
    expect(isFollowUpDue({ nextFollowUpAt: '2026-12-11', status: 'contacted' }, today)).toBe(true);
    expect(isFollowUpDue({ nextFollowUpAt: '2026-12-12', status: 'new' }, today)).toBe(true);
    expect(isFollowUpDue({ nextFollowUpAt: '2025-01-01', status: 'proposal' }, today)).toBe(true);
  });
  it('is false for future or empty dates', () => {
    expect(isFollowUpDue({ nextFollowUpAt: '2026-12-13', status: 'new' }, today)).toBe(false);
    expect(isFollowUpDue({ nextFollowUpAt: '', status: 'new' }, today)).toBe(false);
  });
  it('is false for closed statuses', () => {
    for (const status of ['won', 'lost', 'do_not_contact'] as const) {
      expect(isFollowUpDue({ nextFollowUpAt: '2026-12-01', status }, today)).toBe(false);
    }
  });
});

describe('normalizeType / normalizeStatus', () => {
  it('maps keys and labels case-insensitively', () => {
    expect(normalizeStatus('Do not contact')).toBe('do_not_contact');
    expect(normalizeStatus('do-not-contact')).toBe('do_not_contact');
    expect(normalizeStatus('DO_NOT_CONTACT')).toBe('do_not_contact');
    expect(normalizeStatus(' Replied ')).toBe('replied');
    expect(normalizeType('Ministry')).toBe('ministry');
    expect(normalizeType('PARTNER')).toBe('partner');
  });
  it('returns undefined for unknown or blank values', () => {
    expect(normalizeStatus('archived')).toBeUndefined();
    expect(normalizeStatus('')).toBeUndefined();
    expect(normalizeType('church')).toBeUndefined();
    expect(normalizeType('  ')).toBeUndefined();
  });
});

describe('CSV_HEADER_ALIASES', () => {
  it('has an entry for every LeadInput key and nothing else', () => {
    expect(Object.keys(CSV_HEADER_ALIASES).sort()).toEqual([...LEAD_KEYS].sort());
    for (const key of LEAD_KEYS) expect(CSV_HEADER_ALIASES[key].length).toBeGreaterThan(0);
  });
  it('uses lowercase aliases and never lists one alias under two keys', () => {
    const seen = new Map<string, string>();
    for (const [key, aliases] of Object.entries(CSV_HEADER_ALIASES)) {
      for (const alias of aliases) {
        expect(alias).toBe(alias.toLowerCase());
        expect(seen.get(alias), `alias "${alias}" under ${seen.get(alias)} and ${key}`).toBeUndefined();
        seen.set(alias, key);
      }
    }
  });
  it('includes the documented aliases', () => {
    expect(CSV_HEADER_ALIASES.organization).toEqual(expect.arrayContaining(['organization', 'org', 'ministry', 'company', 'name']));
    expect(CSV_HEADER_ALIASES.contactName).toEqual(expect.arrayContaining(['contact', 'contact name', 'contactname']));
    expect(CSV_HEADER_ALIASES.email).toEqual(expect.arrayContaining(['email', 'e-mail', 'email address']));
    expect(CSV_HEADER_ALIASES.website).toEqual(expect.arrayContaining(['website', 'url', 'site', 'web']));
    expect(CSV_HEADER_ALIASES.country).toEqual(expect.arrayContaining(['country', 'location']));
    expect(CSV_HEADER_ALIASES.notes).toEqual(expect.arrayContaining(['notes', 'note', 'comments']));
    expect(CSV_HEADER_ALIASES.type).toContain('type');
    expect(CSV_HEADER_ALIASES.status).toContain('status');
    expect(CSV_HEADER_ALIASES.source).toContain('source');
    expect(CSV_HEADER_ALIASES.lastContactedAt).toContain('last contacted');
    expect(CSV_HEADER_ALIASES.nextFollowUpAt).toEqual(expect.arrayContaining(['next follow-up', 'follow up']));
  });
});

describe('HTTP contract', () => {
  it('encodes ids in endpoints', () => {
    expect(OUTREACH_ENDPOINTS.leads).toBe('/api/outreach/leads');
    expect(OUTREACH_ENDPOINTS.lead('a b')).toBe('/api/outreach/leads/a%20b');
    expect(OUTREACH_ENDPOINTS.lead('x/y?z')).toBe('/api/outreach/leads/x%2Fy%3Fz');
    expect(OUTREACH_ENDPOINTS.activities('a b')).toBe('/api/outreach/leads/a%20b/activities');
    expect(OUTREACH_ENDPOINTS.import).toBe('/api/outreach/import');
  });
  it('keeps every function route under outreach/ and matching its endpoint', () => {
    expect(OUTREACH_FUNCTION_ROUTES).toEqual({
      leads: 'outreach/leads',
      lead: 'outreach/leads/{id}',
      activities: 'outreach/leads/{id}/activities',
      import: 'outreach/import',
      emailPreview: 'outreach/leads/{id}/email/preview',
      email: 'outreach/leads/{id}/email',
    });
    for (const route of Object.values(OUTREACH_FUNCTION_ROUTES)) expect(route.startsWith('outreach/')).toBe(true);
    expect(`/api/${OUTREACH_FUNCTION_ROUTES.leads}`).toBe(OUTREACH_ENDPOINTS.leads);
    expect(`/api/${OUTREACH_FUNCTION_ROUTES.import}`).toBe(OUTREACH_ENDPOINTS.import);
    expect(`/api/${OUTREACH_FUNCTION_ROUTES.lead.replace('{id}', 'k')}`).toBe(OUTREACH_ENDPOINTS.lead('k'));
    expect(`/api/${OUTREACH_FUNCTION_ROUTES.activities.replace('{id}', 'k')}`).toBe(OUTREACH_ENDPOINTS.activities('k'));
    expect(`/api/${OUTREACH_FUNCTION_ROUTES.emailPreview.replace('{id}', 'k')}`).toBe(OUTREACH_ENDPOINTS.emailPreview('k'));
    expect(`/api/${OUTREACH_FUNCTION_ROUTES.email.replace('{id}', 'k')}`).toBe(OUTREACH_ENDPOINTS.email('k'));
  });
});

describe('field error codes', () => {
  it('types the errors of a failed result as OutreachFieldErrors', () => {
    const r = validateLead(null);
    expect(r.ok).toBe(false);
    if (!r.ok) expectTypeOf(r.errors).toEqualTypeOf<OutreachFieldErrors>();
  });

  it('uses only the codes named by OutreachFieldError', () => {
    const codes: readonly string[] = ['required', 'too_long', 'invalid'] satisfies OutreachFieldError[];
    const results = [
      validateLead({ organization: '', email: 'nope', website: 'x'.repeat(5000) }),
      validateActivity({ kind: 'bogus', summary: '' }),
    ];
    for (const r of results) {
      expect(r.ok).toBe(false);
      if (!r.ok) for (const code of Object.values(r.errors)) expect(codes).toContain(code);
    }
  });
});
