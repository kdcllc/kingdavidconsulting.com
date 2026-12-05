import { describe, expect, it } from 'vitest'
import {
  CONTACT_ENDPOINT,
  DEFAULT_TOPIC,
  HONEYPOT_FIELD,
  LIMITS,
  STATUS,
  TOPICS,
  isEmail,
  isHoneypotFilled,
  isTopicId,
  normalizeEmail,
  validateContact,
} from './contract.js'

const valid = {
  name: 'Ada',
  email: 'ada@example.com',
  topic: 'copilot',
  message: 'Hello, I would like to talk.',
}

describe('constants', () => {
  it('lists topic ids in order', () => {
    expect(TOPICS.map((t) => t.id)).toEqual([
      'ai-strategy',
      'copilot',
      'ai-agents',
      'azure-migration',
      'dotnet-modernization',
      'cost-optimization',
      'ministries',
      'other',
    ])
    expect(TOPICS[7].label).toBe('Something else')
    expect(DEFAULT_TOPIC).toBe('other')
  })
  it('exposes limits, honeypot, endpoint and status', () => {
    expect(LIMITS).toEqual({ nameMax: 100, emailMax: 254, companyMax: 120, messageMin: 10, messageMax: 5000 })
    expect(HONEYPOT_FIELD).toBe('kdc_hp')
    expect(CONTACT_ENDPOINT).toBe('/api/contact')
    expect(STATUS.sent.path).toBe('/contact/thank-you')
    expect(STATUS.error.path).toBe('/contact/error')
    expect(STATUS.sent.title.length).toBeGreaterThan(0)
    expect(STATUS.error.body.length).toBeGreaterThan(0)
  })
})

describe('normalizeEmail / isEmail / isTopicId', () => {
  it('normalizes', () => {
    expect(normalizeEmail('  A@B.COM ')).toBe('a@b.com')
    expect(normalizeEmail(5)).toBe('')
  })
  it('checks emails', () => {
    expect(isEmail('a@b.co')).toBe(true)
    expect(isEmail(1)).toBe(false)
    expect(isEmail('')).toBe(false)
    expect(isEmail('a b@c.com')).toBe(false)
    expect(isEmail('a@@b.com')).toBe(false)
    expect(isEmail('@b.com')).toBe(false)
    expect(isEmail('a@b')).toBe(false)
    expect(isEmail('a@.com')).toBe(false)
    expect(isEmail('a@b.')).toBe(false)
    expect(isEmail('a'.repeat(250) + '@b.com')).toBe(false)
  })
  it('checks topic ids', () => {
    expect(isTopicId('other')).toBe(true)
    expect(isTopicId('nope')).toBe(false)
    expect(isTopicId(undefined)).toBe(false)
  })
})

describe('validateContact', () => {
  it('accepts valid input and trims', () => {
    const r = validateContact({ ...valid, name: '  Ada ', email: ' ADA@Example.com ', message: `  ${valid.message}  ` })
    expect(r).toEqual({ ok: true, value: { name: 'Ada', email: 'ada@example.com', topic: 'copilot', message: valid.message } })
  })
  it('rejects a non-string company as invalid; absent, null or empty company is fine', () => {
    for (const company of [42, { a: 1 }, ['Acme'], true]) {
      expect(validateContact({ ...valid, company })).toEqual({ ok: false, errors: { company: 'invalid' } })
    }
    for (const company of [undefined, null, '']) {
      const r = validateContact({ ...valid, company })
      expect(r.ok && 'company' in r.value).toBe(false)
    }
  })
  it('omits empty company and keeps a given one', () => {
    const a = validateContact({ ...valid, company: '   ' })
    expect(a.ok && 'company' in a.value).toBe(false)
    const b = validateContact({ ...valid, company: ' Acme ' })
    expect(b.ok && b.value.company).toBe('Acme')
  })
  it('rejects non-objects', () => {
    for (const x of [null, undefined, 'x', 3, [], {}]) {
      expect(validateContact(x).ok).toBe(false)
    }
    expect(validateContact(null)).toEqual({ ok: false, errors: { form: 'invalid' } })
  })
  it('reports required fields', () => {
    expect(validateContact({})).toEqual({
      ok: false,
      errors: { name: 'required', email: 'required', topic: 'invalid', message: 'too_short' },
    })
  })
  it('reports too_long, invalid and too_short', () => {
    const r = validateContact({
      name: 'n'.repeat(101),
      email: 'bad',
      company: 'c'.repeat(121),
      topic: 'zzz',
      message: 'short',
    })
    expect(r).toEqual({
      ok: false,
      errors: { name: 'too_long', email: 'invalid', company: 'too_long', topic: 'invalid', message: 'too_short' },
    })
    const r2 = validateContact({ ...valid, email: 'a'.repeat(250) + '@b.com', message: 'm'.repeat(5001) })
    expect(r2).toEqual({ ok: false, errors: { email: 'too_long', message: 'too_long' } })
  })
  it('accepts boundary lengths', () => {
    const r = validateContact({ ...valid, name: 'n'.repeat(100), company: 'c'.repeat(120), message: 'm'.repeat(10) })
    expect(r.ok).toBe(true)
  })
})

describe('isHoneypotFilled', () => {
  it('detects a filled honeypot', () => {
    expect(isHoneypotFilled({ [HONEYPOT_FIELD]: 'bot' })).toBe(true)
    expect(isHoneypotFilled({ [HONEYPOT_FIELD]: '   ' })).toBe(false)
    expect(isHoneypotFilled({ [HONEYPOT_FIELD]: 5 })).toBe(false)
    expect(isHoneypotFilled({})).toBe(false)
    expect(isHoneypotFilled(null)).toBe(false)
  })
})
