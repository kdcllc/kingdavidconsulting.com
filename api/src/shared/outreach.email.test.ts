// Unit tests for the proposal-email part of the shared outreach contract.
import { describe, expect, it } from 'vitest'
import {
  EMAIL_LIMITS,
  EMAIL_TEMPLATE_IDS,
  EMAIL_TEMPLATES,
  OUTREACH_ENDPOINTS,
  OUTREACH_FUNCTION_ROUTES,
  defaultTemplateFor,
  fillTemplate,
  lastEmailWithin,
  leadOpener,
  validateEmailDraft,
} from './outreach.js'

const draft = { subject: 'Hello', body: 'Body text', proposalUrl: '' }

describe('validateEmailDraft', () => {
  it('accepts a complete draft with and without an https proposal link', () => {
    expect(validateEmailDraft(draft)).toEqual({ ok: true, value: draft })
    const withLink = { ...draft, proposalUrl: 'https://example.com/proposal.pdf' }
    expect(validateEmailDraft(withLink)).toEqual({ ok: true, value: withLink })
  })

  it('requires a subject and a body', () => {
    expect(validateEmailDraft({ ...draft, subject: '', body: '' })).toEqual({
      ok: false,
      errors: { subject: 'required', body: 'required' },
    })
  })

  it('rejects a subject with a line break', () => {
    for (const subject of ['Hi\nBcc: x@example.com', 'Hi\rthere']) {
      expect(validateEmailDraft({ ...draft, subject })).toEqual({ ok: false, errors: { subject: 'invalid' } })
    }
  })

  it('caps each field at its limit', () => {
    expect(validateEmailDraft({ ...draft, subject: 's'.repeat(EMAIL_LIMITS.subject) }).ok).toBe(true)
    expect(validateEmailDraft({ ...draft, subject: 's'.repeat(EMAIL_LIMITS.subject + 1) })).toEqual({
      ok: false,
      errors: { subject: 'too_long' },
    })
    expect(validateEmailDraft({ ...draft, body: 'b'.repeat(EMAIL_LIMITS.body + 1) })).toEqual({
      ok: false,
      errors: { body: 'too_long' },
    })
    expect(validateEmailDraft({ ...draft, proposalUrl: `https://example.com/${'p'.repeat(EMAIL_LIMITS.proposalUrl)}` })).toEqual({
      ok: false,
      errors: { proposalUrl: 'too_long' },
    })
  })

  it('takes only https proposal links', () => {
    for (const proposalUrl of ['http://example.com/p', 'javascript:alert(1)', 'example.com/p', 'ftp://example.com/p']) {
      expect(validateEmailDraft({ ...draft, proposalUrl })).toEqual({ ok: false, errors: { proposalUrl: 'invalid' } })
    }
  })

  it('rejects non-string fields and non-objects', () => {
    expect(validateEmailDraft({ subject: 1, body: false, proposalUrl: [] })).toEqual({
      ok: false,
      errors: { subject: 'invalid', body: 'invalid', proposalUrl: 'invalid' },
    })
    for (const raw of [null, 'text', 3, ['a']]) {
      expect(validateEmailDraft(raw)).toEqual({ ok: false, errors: { form: 'invalid' } })
    }
  })
})

describe('lastEmailWithin', () => {
  const today = '2026-12-15'
  it('counts emails from today up to 13 days back, not 14', () => {
    expect(lastEmailWithin([{ kind: 'email', date: today }], today)).toBe(today)
    expect(lastEmailWithin([{ kind: 'email', date: '2026-12-02' }], today)).toBe('2026-12-02')
    expect(lastEmailWithin([{ kind: 'email', date: '2026-12-01' }], today)).toBe('')
  })

  it('returns the latest email date and ignores future dates and other kinds', () => {
    const acts = [
      { kind: 'email' as const, date: '2026-12-05' },
      { kind: 'email' as const, date: '2026-12-10' },
      { kind: 'email' as const, date: '2026-12-20' },
      { kind: 'note' as const, date: '2026-12-14' },
      { kind: 'call' as const, date: '2026-12-14' },
    ]
    expect(lastEmailWithin(acts, today)).toBe('2026-12-10')
    expect(lastEmailWithin([{ kind: 'note', date: today }], today)).toBe('')
  })

  it('returns empty for a bad today', () => {
    expect(lastEmailWithin([{ kind: 'email', date: '2026-12-10' }], 'not-a-date')).toBe('')
  })
})

describe('leadOpener', () => {
  it('reads the first Opener: line in any case', () => {
    expect(leadOpener('Met at conference\nopener:  I loved your Passover seder video.  \nOpener: second')).toBe(
      'I loved your Passover seder video.',
    )
    expect(leadOpener('no opener here')).toBe('')
    expect(leadOpener('')).toBe('')
  })
})

describe('templates', () => {
  const lead = { contactName: 'Dana', organization: 'Beth Shalom', notes: 'Opener: Your Sukkot outreach caught my eye.', type: 'ministry' as const }

  it('fills name, organization and opener', () => {
    const body = fillTemplate(EMAIL_TEMPLATES.ministry.body, lead)
    expect(body.startsWith('Hi Dana,\n\nYour Sukkot outreach caught my eye.\n\nI run King David Consulting')).toBe(true)
    expect(body).not.toContain('{{')
    expect(fillTemplate(EMAIL_TEMPLATES.ministry.subject, lead)).toBe("Engineering help for Beth Shalom's ministry tech")
  })

  it('falls back to "<organization> team" and drops the opener line when there is none', () => {
    const body = fillTemplate(EMAIL_TEMPLATES.business.body, { ...lead, contactName: '  ', notes: '' })
    expect(body.startsWith('Hi Beth Shalom team,\n\nI run King David Consulting')).toBe(true)
    expect(body).not.toContain('\n\n\n')
  })

  it('picks ministry for ministry leads and business otherwise', () => {
    expect(defaultTemplateFor({ type: 'ministry' })).toBe('ministry')
    for (const type of ['business', 'nonprofit', 'partner'] as const) expect(defaultTemplateFor({ type })).toBe('business')
  })

  it('has a blank template and makes no location claim', () => {
    expect(EMAIL_TEMPLATE_IDS).toEqual(['ministry', 'business', 'blank'])
    expect(EMAIL_TEMPLATES.blank).toMatchObject({ subject: '', body: '' })
    for (const id of EMAIL_TEMPLATE_IDS) {
      const t = EMAIL_TEMPLATES[id]
      expect(`${t.subject}\n${t.body}`).not.toMatch(/\b(Monroe|Sparta|North Carolina|NC|Charlotte|based in|located in)\b/i)
    }
  })
})

describe('email endpoints', () => {
  it('encode the lead id and match the function routes', () => {
    expect(OUTREACH_ENDPOINTS.emailPreview('a/b')).toBe('/api/outreach/leads/a%2Fb/email/preview')
    expect(OUTREACH_ENDPOINTS.email('a b')).toBe('/api/outreach/leads/a%20b/email')
    expect(OUTREACH_FUNCTION_ROUTES.emailPreview).toBe('outreach/leads/{id}/email/preview')
    expect(OUTREACH_FUNCTION_ROUTES.email).toBe('outreach/leads/{id}/email')
  })
})
