import { createHmac, randomBytes, randomInt as cryptoRandomInt, timingSafeEqual } from 'node:crypto';
import { safeParse } from 'valibot';
import { challengeTokenPayloadSchema } from '../shared/schemas.js';
import { CHALLENGE_LIMITS, parseChallengeAnswer, type ChallengeResponse } from '../shared/contract.js';

export type TokenFailure = 'challenge_missing' | 'challenge_bad_token' | 'challenge_too_fast' | 'challenge_stale';

export type ReadTokenResult =
  { ok: true; nonce: string; issuedAt: number; expiresAt: number; answerHash: string } | { ok: false; reason: TokenFailure };

/** Allowed clock skew for a token issued "in the future". */
const FUTURE_SKEW_MS = 60000;

const hmac = (secret: string, data: string, encoding: 'hex' | 'base64url'): string =>
  createHmac('sha256', secret).update(data).digest(encoding);

const answerHashOf = (secret: string, nonce: string, answer: number): string => hmac(secret, `ans:${nonce}:${String(answer)}`, 'hex');

/** Constant-time string compare; false on a length mismatch. */
function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/** Create a random arithmetic question and a signed token that carries only a keyed hash of the answer. */
export function createChallenge(opts: {
  secret: string;
  now: number;
  randomInt?: (min: number, maxExclusive: number) => number;
  nonce?: () => string;
}): ChallengeResponse {
  const { secret, now } = opts;
  if (!secret) throw new Error('challenge secret missing');
  const rand = opts.randomInt ?? cryptoRandomInt;
  const nonce = (opts.nonce ?? (() => randomBytes(18).toString('base64url')))();

  const plus = rand(0, 2) === 0;
  let a: number;
  let b: number;
  let answer: number;
  if (plus) {
    a = rand(1, 10);
    b = rand(1, 10);
    answer = a + b;
  } else {
    a = rand(2, 10);
    b = rand(1, a + 1);
    answer = a - b;
  }
  const question = `What is ${a} ${plus ? 'plus' : 'minus'} ${b}?`;

  const payload = Buffer.from(JSON.stringify({ v: 1, n: nonce, iat: now, h: answerHashOf(secret, nonce, answer) })).toString('base64url');
  const signature = hmac(secret, `tok:${payload}`, 'base64url');
  return { question, token: `${payload}.${signature}` };
}

/** Verify a token's signature and age. Never throws. */
export function readToken(opts: { secret: string; token: unknown; now: number }): ReadTokenResult {
  const { secret, token, now } = opts;
  const bad = { ok: false, reason: 'challenge_bad_token' } as const;
  try {
    if (typeof token !== 'string' || token.length === 0) return { ok: false, reason: 'challenge_missing' };
    if (token.length > CHALLENGE_LIMITS.tokenMax || !secret) return bad;

    const parts = token.split('.');
    if (parts.length !== 2) return bad;
    const [payload, signature] = parts;
    if (payload === undefined || signature === undefined) return bad;
    if (!safeEqual(signature, hmac(secret, `tok:${payload}`, 'base64url'))) return bad;

    const data: unknown = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    const parsed = safeParse(challengeTokenPayloadSchema, data);
    if (!parsed.success) return bad;
    const { n, iat, h } = parsed.output;

    if (iat > now + FUTURE_SKEW_MS) return bad;
    const age = now - iat;
    if (age < CHALLENGE_LIMITS.minAgeMs) return { ok: false, reason: 'challenge_too_fast' };
    if (age > CHALLENGE_LIMITS.maxAgeMs) return { ok: false, reason: 'challenge_stale' };
    return { ok: true, nonce: n, issuedAt: iat, expiresAt: iat + CHALLENGE_LIMITS.maxAgeMs, answerHash: h };
  } catch {
    return bad;
  }
}

/** Constant-time check of a submitted answer against the token's keyed hash. Never throws. */
export function answerMatches(opts: { secret: string; nonce: string; answerHash: string; answer: unknown }): boolean {
  try {
    const parsed = parseChallengeAnswer(opts.answer);
    if (parsed === null || !opts.secret) return false;
    return safeEqual(answerHashOf(opts.secret, opts.nonce, parsed), opts.answerHash);
  } catch {
    return false;
  }
}
