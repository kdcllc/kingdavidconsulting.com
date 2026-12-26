import { describe, expect, it } from 'vitest';
import {
  CHALLENGE_ANSWER_FIELD,
  CHALLENGE_ENDPOINT,
  CHALLENGE_LIMITS,
  CHALLENGE_TOKEN_FIELD,
  CONTACT_ENDPOINT,
  DEFAULT_TOPIC,
  HONEYPOT_FIELD,
  LIMITS,
  STATUS,
  TOPICS,
  isEmail,
  isChallengeResponse,
  isHoneypotFilled,
  isTopicId,
  normalizeEmail,
  parseChallengeAnswer,
  validateContact,
} from './contract.js';

const valid = {
  name: 'Ada',
  email: 'ada@example.com',
  topic: 'copilot',
  message: 'Hello, I would like to talk.',
};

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
      'privacy',
      'other',
    ]);
    expect(TOPICS.find((t) => t.id === 'privacy')?.label).toBe('Privacy request');
    expect(TOPICS.at(-1)).toEqual({ id: 'other', label: 'Something else' });
    expect(DEFAULT_TOPIC).toBe('other');
  });
  it('exposes limits, honeypot, endpoint and status', () => {
    expect(LIMITS).toEqual({ nameMax: 100, emailMax: 254, companyMax: 120, messageMin: 10, messageMax: 5000 });
    expect(HONEYPOT_FIELD).toBe('kdc_hp');
    expect(CONTACT_ENDPOINT).toBe('/api/contact');
    expect(STATUS.sent.path).toBe('/contact/thank-you');
    expect(STATUS.error.path).toBe('/contact/error');
    expect(STATUS.sent.title.length).toBeGreaterThan(0);
    expect(STATUS.error.body.length).toBeGreaterThan(0);
  });
});

describe('challenge constants', () => {
  it('exposes endpoint, field names and limits', () => {
    expect(CHALLENGE_ENDPOINT).toBe('/api/challenge');
    expect(CHALLENGE_TOKEN_FIELD).toBe('challengeToken');
    expect(CHALLENGE_ANSWER_FIELD).toBe('challengeAnswer');
    expect(CHALLENGE_LIMITS).toEqual({ minAgeMs: 3000, maxAgeMs: 7200000, answerMaxLength: 3, questionMax: 200, tokenMax: 1024 });
  });
});

describe('parseChallengeAnswer', () => {
  it('accepts 1..3 digit strings (trimmed) and returns the integer', () => {
    expect(parseChallengeAnswer('7')).toBe(7);
    expect(parseChallengeAnswer(' 42 ')).toBe(42);
    expect(parseChallengeAnswer('007')).toBe(7);
    expect(parseChallengeAnswer('999')).toBe(999);
    expect(parseChallengeAnswer('0')).toBe(0);
  });
  it('accepts non-negative safe integers of at most 3 digits', () => {
    expect(parseChallengeAnswer(0)).toBe(0);
    expect(parseChallengeAnswer(12)).toBe(12);
    expect(parseChallengeAnswer(999)).toBe(999);
  });
  it('rejects everything else without throwing', () => {
    const bad: unknown[] = [
      '',
      '   ',
      '-1',
      '+1',
      '1.5',
      '1e2',
      'abc',
      '12a',
      '1 2',
      '1000',
      '٣',
      1000,
      -1,
      1.5,
      NaN,
      Infinity,
      Number.MAX_SAFE_INTEGER + 1,
      {},
      [],
      [7],
      null,
      undefined,
      true,
    ];
    for (const v of bad) expect(parseChallengeAnswer(v)).toBeNull();
  });
});

describe('isChallengeResponse', () => {
  it('accepts a bounded question and token', () => {
    expect(isChallengeResponse({ question: 'What is 3 + 4?', token: 'abc' })).toBe(true);
    expect(isChallengeResponse({ question: 'q'.repeat(200), token: 't'.repeat(1024) })).toBe(true);
  });
  it('rejects missing, empty, oversize, mistyped and non-object values', () => {
    expect(isChallengeResponse({ question: '', token: 'abc' })).toBe(false);
    expect(isChallengeResponse({ question: 'q', token: '' })).toBe(false);
    expect(isChallengeResponse({ question: 'q'.repeat(201), token: 'abc' })).toBe(false);
    expect(isChallengeResponse({ question: 'q', token: 't'.repeat(1025) })).toBe(false);
    expect(isChallengeResponse({ question: 'q' })).toBe(false);
    expect(isChallengeResponse({ token: 't' })).toBe(false);
    expect(isChallengeResponse({ question: 1, token: 't' })).toBe(false);
    expect(isChallengeResponse({ question: 'q', token: 5 })).toBe(false);
    expect(isChallengeResponse(Object.assign(['x'], { question: 'q', token: 't' }))).toBe(false);
    for (const v of [null, undefined, 'x', 3, [], [{ question: 'q', token: 't' }]]) expect(isChallengeResponse(v)).toBe(false);
  });
});

describe('normalizeEmail / isEmail / isTopicId', () => {
  it('normalizes', () => {
    expect(normalizeEmail('  A@B.COM ')).toBe('a@b.com');
    expect(normalizeEmail(5)).toBe('');
  });
  it('checks emails', () => {
    expect(isEmail('a@b.co')).toBe(true);
    expect(isEmail(1)).toBe(false);
    expect(isEmail('')).toBe(false);
    expect(isEmail('a b@c.com')).toBe(false);
    expect(isEmail('a@@b.com')).toBe(false);
    expect(isEmail('@b.com')).toBe(false);
    expect(isEmail('a@b')).toBe(false);
    expect(isEmail('a@.com')).toBe(false);
    expect(isEmail('a@b.')).toBe(false);
    expect(isEmail('a'.repeat(250) + '@b.com')).toBe(false);
  });
  it('checks topic ids', () => {
    expect(isTopicId('other')).toBe(true);
    expect(isTopicId('privacy')).toBe(true);
    expect(isTopicId('nope')).toBe(false);
    expect(isTopicId(undefined)).toBe(false);
  });
});

describe('validateContact', () => {
  it('accepts valid input and trims', () => {
    const r = validateContact({ ...valid, name: '  Ada ', email: ' ADA@Example.com ', message: `  ${valid.message}  ` });
    expect(r).toEqual({ ok: true, value: { name: 'Ada', email: 'ada@example.com', topic: 'copilot', message: valid.message } });
  });
  it('rejects a non-string company as invalid; absent, null or empty company is fine', () => {
    for (const company of [42, { a: 1 }, ['Acme'], true]) {
      expect(validateContact({ ...valid, company })).toEqual({ ok: false, errors: { company: 'invalid' } });
    }
    for (const company of [undefined, null, '']) {
      const r = validateContact({ ...valid, company });
      expect(r.ok && 'company' in r.value).toBe(false);
    }
  });
  it('ignores challenge fields', () => {
    const r = validateContact({ ...valid, [CHALLENGE_TOKEN_FIELD]: 'tok', [CHALLENGE_ANSWER_FIELD]: '7' });
    expect(r).toEqual({ ok: true, value: { name: 'Ada', email: 'ada@example.com', topic: 'copilot', message: valid.message } });
    expect(validateContact({ [CHALLENGE_TOKEN_FIELD]: 'tok' }).ok).toBe(false);
  });
  it('omits empty company and keeps a given one', () => {
    const a = validateContact({ ...valid, company: '   ' });
    expect(a.ok && 'company' in a.value).toBe(false);
    const b = validateContact({ ...valid, company: ' Acme ' });
    expect(b.ok && b.value.company).toBe('Acme');
  });
  it('rejects non-objects', () => {
    for (const x of [null, undefined, 'x', 3, [], {}]) {
      expect(validateContact(x).ok).toBe(false);
    }
    expect(validateContact(null)).toEqual({ ok: false, errors: { form: 'invalid' } });
  });
  it('reports required fields', () => {
    expect(validateContact({})).toEqual({
      ok: false,
      errors: { name: 'required', email: 'required', topic: 'invalid', message: 'too_short' },
    });
  });
  it('reports too_long, invalid and too_short', () => {
    const r = validateContact({
      name: 'n'.repeat(101),
      email: 'bad',
      company: 'c'.repeat(121),
      topic: 'zzz',
      message: 'short',
    });
    expect(r).toEqual({
      ok: false,
      errors: { name: 'too_long', email: 'invalid', company: 'too_long', topic: 'invalid', message: 'too_short' },
    });
    const r2 = validateContact({ ...valid, email: 'a'.repeat(250) + '@b.com', message: 'm'.repeat(5001) });
    expect(r2).toEqual({ ok: false, errors: { email: 'too_long', message: 'too_long' } });
  });
  it('accepts boundary lengths', () => {
    const r = validateContact({ ...valid, name: 'n'.repeat(100), company: 'c'.repeat(120), message: 'm'.repeat(10) });
    expect(r.ok).toBe(true);
  });
});

describe('isHoneypotFilled', () => {
  it('detects a filled honeypot', () => {
    expect(isHoneypotFilled({ [HONEYPOT_FIELD]: 'bot' })).toBe(true);
    expect(isHoneypotFilled({ [HONEYPOT_FIELD]: '   ' })).toBe(false);
    expect(isHoneypotFilled({ [HONEYPOT_FIELD]: 5 })).toBe(false);
    expect(isHoneypotFilled({})).toBe(false);
    expect(isHoneypotFilled(null)).toBe(false);
  });
});
