import { describe, expect, it } from 'vitest';
import { createHmac } from 'node:crypto';
import { CHALLENGE_LIMITS } from '../shared/contract.js';
import { answerMatches, createChallenge, readToken } from './challenge.js';

const SECRET = 'test-secret';
const NOW = 1_700_000_000_000;
const NONCE = 'nonce-fixed-0123456789ab';

/** randomInt stub returning queued values, asserting each call's bounds. */
function seq(values: number[]) {
  const calls: Array<[number, number]> = [];
  const fn = (min: number, max: number) => {
    calls.push([min, max]);
    const v = values.shift();
    if (v === undefined) throw new Error('randomInt queue empty');
    expect(v).toBeGreaterThanOrEqual(min);
    expect(v).toBeLessThan(max);
    return v;
  };
  return { fn, calls };
}

const make = (values: number[], secret = SECRET, now = NOW) => {
  const r = seq(values);
  return { ...createChallenge({ secret, now, randomInt: r.fn, nonce: () => NONCE }), calls: r.calls };
};

const sign = (secret: string, payload: string) => createHmac('sha256', secret).update(`tok:${payload}`).digest('base64url');
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
const ansHash = (secret: string, nonce: string, ans: number) => createHmac('sha256', secret).update(`ans:${nonce}:${ans}`).digest('hex');
const forge = (obj: unknown, secret = SECRET) => {
  const p = b64(obj);
  return `${p}.${sign(secret, p)}`;
};

describe('createChallenge', () => {
  it('builds a plus question with its answer', () => {
    const c = make([0, 3, 4]);
    expect(c.question).toBe('What is 3 plus 4?');
    expect(c.calls).toEqual([
      [0, 2],
      [1, 10],
      [1, 10],
    ]);
    const t = readToken({ secret: SECRET, token: c.token, now: NOW + CHALLENGE_LIMITS.minAgeMs });
    expect(t.ok).toBe(true);
    if (t.ok) {
      expect(answerMatches({ secret: SECRET, nonce: t.nonce, answerHash: t.answerHash, answer: '7' })).toBe(true);
    }
  });

  it('builds a minus question with its answer', () => {
    const c = make([1, 9, 4]);
    expect(c.question).toBe('What is 9 minus 4?');
    expect(c.calls).toEqual([
      [0, 2],
      [2, 10],
      [1, 10],
    ]);
    const t = readToken({ secret: SECRET, token: c.token, now: NOW + CHALLENGE_LIMITS.minAgeMs });
    if (!t.ok) throw new Error('expected ok');
    expect(answerMatches({ secret: SECRET, nonce: t.nonce, answerHash: t.answerHash, answer: 5 })).toBe(true);
  });

  it('never yields a negative minus answer at the bounds', () => {
    const lo = make([1, 2, 1]);
    expect(lo.question).toBe('What is 2 minus 1?');
    const eq = make([1, 2, 2]);
    expect(eq.question).toBe('What is 2 minus 2?');
    expect(eq.calls[2]).toEqual([1, 3]);
    const t = readToken({ secret: SECRET, token: eq.token, now: NOW + CHALLENGE_LIMITS.minAgeMs });
    if (!t.ok) throw new Error('expected ok');
    expect(answerMatches({ secret: SECRET, nonce: t.nonce, answerHash: t.answerHash, answer: 0 })).toBe(true);
    // exhaustive: the second operand is bounded by the first, so no minus question can go below zero
    for (let a = 2; a < 10; a++) {
      const c = make([1, a, 1]);
      expect(c.calls[2]).toEqual([1, a + 1]);
      const [, x, y] = /^What is (\d+) minus (\d+)\?$/.exec(make([1, a, a]).question) ?? [];
      expect(Number(x) - Number(y)).toBe(0);
    }
  });

  it('answers range 0..18 for the extremes', () => {
    const max = make([0, 9, 9]);
    const t = readToken({ secret: SECRET, token: max.token, now: NOW + CHALLENGE_LIMITS.minAgeMs });
    if (!t.ok) throw new Error('expected ok');
    expect(answerMatches({ secret: SECRET, nonce: t.nonce, answerHash: t.answerHash, answer: '18' })).toBe(true);
  });

  it('keeps the plain answer out of the payload and encodes the expected fields', () => {
    const c = make([0, 3, 4]);
    const [p = '', s = ''] = c.token.split('.');
    const json = Buffer.from(p, 'base64url').toString('utf8');
    expect(JSON.parse(json)).toEqual({ v: 1, n: NONCE, iat: NOW, h: ansHash(SECRET, NONCE, 7) });
    expect(Object.keys(JSON.parse(json) as Record<string, unknown>)).toEqual(['v', 'n', 'iat', 'h']);
    expect(json).not.toMatch(/"answer"/);
    expect(json).not.toContain('"7"');
    expect(s).toBe(sign(SECRET, p));
    expect(c.token.length).toBeLessThanOrEqual(CHALLENGE_LIMITS.tokenMax);
  });

  it('uses real crypto defaults with a 24-char nonce', () => {
    const c = createChallenge({ secret: SECRET, now: NOW });
    expect(c.question).toMatch(/^What is \d+ (plus|minus) \d+\?$/);
    const t = readToken({ secret: SECRET, token: c.token, now: NOW + CHALLENGE_LIMITS.minAgeMs });
    if (!t.ok) throw new Error('expected ok');
    expect(t.nonce).toHaveLength(24);
  });

  it('throws on an empty secret', () => {
    expect(() => createChallenge({ secret: '', now: NOW })).toThrow('challenge secret missing');
  });
});

describe('readToken', () => {
  const token = make([0, 3, 4]).token;
  const at = (age: number, t = token, secret = SECRET) => readToken({ secret, token: t, now: NOW + age });

  it('round trips', () => {
    const r = at(CHALLENGE_LIMITS.minAgeMs);
    expect(r).toEqual({
      ok: true,
      nonce: NONCE,
      issuedAt: NOW,
      expiresAt: NOW + CHALLENGE_LIMITS.maxAgeMs,
      answerHash: ansHash(SECRET, NONCE, 7),
    });
  });

  it('enforces the age boundaries exactly', () => {
    expect(at(CHALLENGE_LIMITS.minAgeMs - 1)).toEqual({ ok: false, reason: 'challenge_too_fast' });
    expect(at(CHALLENGE_LIMITS.minAgeMs).ok).toBe(true);
    expect(at(CHALLENGE_LIMITS.maxAgeMs).ok).toBe(true);
    expect(at(CHALLENGE_LIMITS.maxAgeMs + 1)).toEqual({ ok: false, reason: 'challenge_stale' });
  });

  it('handles a future iat', () => {
    expect(at(-60000)).toEqual({ ok: false, reason: 'challenge_too_fast' });
    expect(at(-60001)).toEqual({ ok: false, reason: 'challenge_bad_token' });
  });

  it('reports missing tokens', () => {
    for (const t of [undefined, null, '', 42, {}]) {
      expect(readToken({ secret: SECRET, token: t, now: NOW })).toEqual({ ok: false, reason: 'challenge_missing' });
    }
  });

  it('rejects an over-long token', () => {
    const long = forge({ v: 1, n: 'x'.repeat(CHALLENGE_LIMITS.tokenMax), iat: NOW, h: 'h' });
    expect(at(CHALLENGE_LIMITS.minAgeMs, long)).toEqual({ ok: false, reason: 'challenge_bad_token' });
  });

  it('accepts a token of exactly tokenMax characters and rejects one more', () => {
    // '=' ends base64url decoding, so padding lengthens a validly signed token without changing its payload.
    const sized = (length: number) => {
      const body = b64({ v: 1, n: 'x', iat: NOW, h: 'h' });
      const signatureLength = sign(SECRET, body).length;
      const p = body.padEnd(length - signatureLength - 1, '=');
      return `${p}.${sign(SECRET, p)}`;
    };
    const max = sized(CHALLENGE_LIMITS.tokenMax);
    const over = sized(CHALLENGE_LIMITS.tokenMax + 1);
    expect(max).toHaveLength(CHALLENGE_LIMITS.tokenMax);
    expect(over).toHaveLength(CHALLENGE_LIMITS.tokenMax + 1);
    expect(at(CHALLENGE_LIMITS.minAgeMs, max).ok).toBe(true);
    expect(at(CHALLENGE_LIMITS.minAgeMs, over)).toEqual({ ok: false, reason: 'challenge_bad_token' });
  });

  it('rejects a signed payload whose iat overflows to -Infinity', () => {
    const raw = '{"v":1,"n":"x","iat":-1e999,"h":"h"}';
    expect((JSON.parse(raw) as { iat: number }).iat).toBe(-Infinity);
    const p = Buffer.from(raw).toString('base64url');
    expect(at(CHALLENGE_LIMITS.minAgeMs, `${p}.${sign(SECRET, p)}`)).toEqual({ ok: false, reason: 'challenge_bad_token' });
  });

  it('rejects the wrong shape', () => {
    const [p = '', s = ''] = token.split('.');
    for (const t of ['nodots', `${p}.${s}.x`, `${p}.`, '.', `.${s}`]) {
      expect(at(CHALLENGE_LIMITS.minAgeMs, t)).toEqual({ ok: false, reason: 'challenge_bad_token' });
    }
  });

  it('rejects a tampered payload', () => {
    const [p = '', s = ''] = token.split('.');
    const obj = JSON.parse(Buffer.from(p, 'base64url').toString('utf8')) as Record<string, unknown>;
    const forged = `${b64({ ...obj, iat: NOW - 1000 })}.${s}`;
    expect(at(CHALLENGE_LIMITS.minAgeMs, forged)).toEqual({ ok: false, reason: 'challenge_bad_token' });
  });

  it('rejects a tampered signature', () => {
    const [p = '', s = ''] = token.split('.');
    const flipped = (s[0] === 'A' ? 'B' : 'A') + s.slice(1);
    expect(at(CHALLENGE_LIMITS.minAgeMs, `${p}.${flipped}`)).toEqual({ ok: false, reason: 'challenge_bad_token' });
    expect(at(CHALLENGE_LIMITS.minAgeMs, `${p}.${s.slice(1)}`)).toEqual({ ok: false, reason: 'challenge_bad_token' });
  });

  it('rejects the wrong secret and an empty secret', () => {
    expect(at(CHALLENGE_LIMITS.minAgeMs, token, 'other-secret')).toEqual({ ok: false, reason: 'challenge_bad_token' });
    expect(at(CHALLENGE_LIMITS.minAgeMs, token, '')).toEqual({ ok: false, reason: 'challenge_bad_token' });
    expect(at(CHALLENGE_LIMITS.minAgeMs, forge({ v: 1, n: 'x', iat: NOW, h: 'h' }, ''), '')).toEqual({
      ok: false,
      reason: 'challenge_bad_token',
    });
  });

  it('accepts a correctly forged token as a baseline for the shape checks', () => {
    const good = { v: 1, n: 'x', iat: NOW, h: 'abc' };
    expect(at(CHALLENGE_LIMITS.minAgeMs, forge(good)).ok).toBe(true);
  });

  it('rejects signed payloads with a bad shape', () => {
    const bads: unknown[] = [
      { v: 2, n: 'x', iat: NOW, h: 'h' },
      { n: 'x', iat: NOW, h: 'h' },
      { v: 1, n: 5, iat: NOW, h: 'h' },
      { v: 1, n: 'x', iat: NOW, h: 5 },
      { v: 1, n: 'x', iat: '1', h: 'h' },
      { v: 1, n: 'x', h: 'h' },
      [1, 2],
      null,
      'str',
    ];
    for (const b of bads) {
      expect(at(CHALLENGE_LIMITS.minAgeMs, forge(b))).toEqual({ ok: false, reason: 'challenge_bad_token' });
    }
    // non-finite iat serialises to null in JSON, which is also rejected
    expect(at(CHALLENGE_LIMITS.minAgeMs, forge({ v: 1, n: 'x', iat: null, h: 'h' }))).toEqual({
      ok: false,
      reason: 'challenge_bad_token',
    });
  });

  it('rejects signed unparsable JSON', () => {
    const p = Buffer.from('not json{').toString('base64url');
    expect(at(CHALLENGE_LIMITS.minAgeMs, `${p}.${sign(SECRET, p)}`)).toEqual({
      ok: false,
      reason: 'challenge_bad_token',
    });
  });
});

describe('answerMatches', () => {
  const c = make([0, 3, 4]);
  const t = readToken({ secret: SECRET, token: c.token, now: NOW + CHALLENGE_LIMITS.minAgeMs + 1 });
  if (!t.ok) throw new Error('setup');
  const base = { secret: SECRET, nonce: t.nonce, answerHash: t.answerHash };

  it('accepts string, number and leading-zero answers', () => {
    expect(answerMatches({ ...base, answer: '7' })).toBe(true);
    expect(answerMatches({ ...base, answer: 7 })).toBe(true);
    expect(answerMatches({ ...base, answer: '07' })).toBe(true);
    expect(answerMatches({ ...base, answer: ' 7 ' })).toBe(true);
  });

  it('rejects a wrong answer', () => {
    expect(answerMatches({ ...base, answer: '8' })).toBe(false);
    expect(answerMatches({ ...base, answer: 6 })).toBe(false);
  });

  it('rejects non-numeric answers', () => {
    for (const a of ['seven', '', '7a', '-7', '1.5', 7.5, null, undefined, {}, '1234']) {
      expect(answerMatches({ ...base, answer: a })).toBe(false);
    }
  });

  it('rejects an empty or wrong secret, wrong nonce and malformed hash', () => {
    expect(answerMatches({ ...base, secret: '', answer: '7' })).toBe(false);
    expect(answerMatches({ secret: '', nonce: 'x', answerHash: ansHash('', 'x', 7), answer: '7' })).toBe(false);
    expect(answerMatches({ ...base, secret: 'other', answer: '7' })).toBe(false);
    expect(answerMatches({ ...base, nonce: 'other', answer: '7' })).toBe(false);
    expect(answerMatches({ ...base, answerHash: 'short', answer: '7' })).toBe(false);
    expect(answerMatches({ ...base, answerHash: '', answer: '7' })).toBe(false);
  });
});

describe('readToken payload shape (pinned)', () => {
  const signed = (payload: unknown) => {
    const p = b64(payload);
    return `${p}.${sign(SECRET, p)}`;
  };
  it.each([
    ['wrong version', { v: 2, n: 'x', iat: NOW - 10_000, h: 'h' }],
    ['non-string nonce', { v: 1, n: 5, iat: NOW - 10_000, h: 'h' }],
    ['non-string hash', { v: 1, n: 'x', iat: NOW - 10_000, h: 5 }],
    ['string issue time', { v: 1, n: 'x', iat: 'soon', h: 'h' }],
    ['array payload', [1, 2]],
    ['null payload', null],
  ])('rejects a signed token with %s as challenge_bad_token', (_label, payload) => {
    expect(readToken({ secret: SECRET, token: signed(payload), now: NOW })).toEqual({ ok: false, reason: 'challenge_bad_token' });
  });
});
