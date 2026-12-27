// HTTP handlers with injected dependencies. SDK-free.
import {
  CHALLENGE_ANSWER_FIELD,
  CHALLENGE_TOKEN_FIELD,
  STATUS,
  isHoneypotFilled,
  parseChallengeAnswer,
  validateContact,
  type ContactErrors,
  type ContactInput,
} from '../shared/contract.js';
import { answerMatches, createChallenge, readToken, type TokenFailure } from './challenge.js';
import { clientIp, json, parseBody, redirect, wantsJson, type Req, type Res } from './http.js';
import { hashIp } from './ip.js';
import { MailThrottledError, contactMessage, type Mailer } from './mailer.js';
import type { NonceStore } from './nonces.js';
import type { Limiter } from './ratelimit.js';
import { spamReason, type SpamReason } from './spam.js';

export interface ContactDeps {
  mailer: Mailer;
  limiter: Limiter;
  nonces: NonceStore;
  now: () => number;
  config: { mailFrom: string; contactTo: string; ipSalt: string; challengeSecret: string };
  log?: (...a: unknown[]) => void;
  /** Records a sent inquiry; absent = no recording. */
  recordInquiry?: (input: ContactInput, nowIso: string) => Promise<unknown>;
}

/** The longest the visitor waits for the inquiry to be recorded. */
const RECORD_TIMEOUT_MS = 2000;

export type RejectReason =
  | 'honeypot'
  | 'rate_limited'
  | 'invalid'
  | TokenFailure
  | 'challenge_answer_missing'
  | 'challenge_reused'
  | 'challenge_wrong'
  | SpamReason
  | 'nonce_store_error';

const ok = (req: Req): Res => (wantsJson(req.headers?.accept) ? json(200, { ok: true }) : redirect(STATUS.sent.path));

export function fail(req: Req, status: number, error: 'invalid' | 'rate_limited' | 'server', fields?: ContactErrors): Res {
  if (!wantsJson(req.headers?.accept)) return redirect(STATUS.error.path);
  const body: { ok: false; error: string; fields?: ContactErrors } = { ok: false, error };
  if (fields) body.fields = fields;
  return json(status, body);
}

export function handleChallenge(req: Req, deps: { secret: string; now: () => number }): Res {
  if (req.method !== 'GET') return json(405, { ok: false, error: 'invalid' });
  return {
    status: 200,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    jsonBody: createChallenge({ secret: deps.secret, now: deps.now() }),
  };
}

/** Best effort: a slow or failing store is logged by kind only and never changes the response. */
async function recordSent(input: ContactInput, deps: ContactDeps): Promise<void> {
  if (!deps.recordInquiry) return;
  const timedOut = Symbol('timeout');
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<typeof timedOut>((resolve) => {
    timer = setTimeout(() => resolve(timedOut), RECORD_TIMEOUT_MS);
  });
  try {
    const work = deps.recordInquiry(input, new Date(deps.now()).toISOString());
    if ((await Promise.race([work, timeout])) === timedOut) deps.log?.('inquiry timeout');
  } catch (err) {
    const e = err as { statusCode?: number; code?: string; name?: string } | null | undefined;
    deps.log?.(`inquiry failed: ${e?.statusCode ?? e?.code ?? e?.name ?? 'unknown'}`);
  } finally {
    clearTimeout(timer);
  }
}

export async function handleContact(req: Req, deps: ContactDeps): Promise<Res> {
  // Oversized bodies (req.tooLarge) are rejected with 413 by the entry point (index.ts) before this runs.
  if (req.method !== 'POST') return json(405, { ok: false, error: 'invalid' });
  // Reason codes only: never the input, token, nonce or answer.
  const reject = (reason: RejectReason): void => deps.log?.('contact: rejected', reason);
  const input = parseBody({ contentType: req.headers?.['content-type'], text: req.text });
  if (isHoneypotFilled(input)) {
    reject('honeypot');
    return ok(req);
  }
  const ipKey = hashIp(clientIp(req.headers), deps.config.ipSalt);
  if (!(await deps.limiter.check(`c:${ipKey}`))) {
    reject('rate_limited');
    return fail(req, 429, 'rate_limited');
  }
  const v = validateContact(input);
  if (!v.ok) {
    reject('invalid');
    return fail(req, 400, 'invalid', v.errors);
  }
  const secret = deps.config.challengeSecret;
  const token = readToken({ secret, token: input[CHALLENGE_TOKEN_FIELD], now: deps.now() });
  if (!token.ok) {
    reject(token.reason);
    return fail(req, 400, 'invalid', { challenge: 'expired' });
  }
  const answer = input[CHALLENGE_ANSWER_FIELD];
  if (parseChallengeAnswer(answer) === null) {
    reject('challenge_answer_missing');
    return fail(req, 400, 'invalid', { challenge: 'required' });
  }
  const consumed = await deps.nonces.consume(token.nonce, token.expiresAt);
  if (consumed === 'reused') {
    reject('challenge_reused');
    return fail(req, 400, 'invalid', { challenge: 'expired' });
  }
  if (consumed === 'error') reject('nonce_store_error'); // fail open
  if (!answerMatches({ secret, nonce: token.nonce, answerHash: token.answerHash, answer })) {
    reject('challenge_wrong');
    return fail(req, 400, 'invalid', { challenge: 'invalid' });
  }
  const spam = spamReason(v.value);
  if (spam) {
    reject(spam);
    return ok(req);
  }
  try {
    await deps.mailer.send(contactMessage({ from: deps.config.mailFrom, to: deps.config.contactTo, input: v.value }));
  } catch (err) {
    if (err instanceof MailThrottledError) return fail(req, 429, 'rate_limited');
    // Log the failure kind only: never the message, name or address.
    const e = err as { statusCode?: number; code?: string; name?: string };
    deps.log?.('contact: send failed', e?.statusCode ?? e?.code ?? e?.name);
    return fail(req, 500, 'server');
  }
  await recordSent(v.value, deps);
  return ok(req);
}
