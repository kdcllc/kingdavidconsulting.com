// POST /api/waitlist handler with injected dependencies. SDK-free. Always answers JSON.
// Logs carry reason codes and status codes only: never a name, email, answer, token or IP.
import { isHoneypotFilled, parseChallengeAnswer } from '../../shared/contract.js';
import {
  CHALLENGE_ANSWER_FIELD,
  CHALLENGE_TOKEN_FIELD,
  scoreWaitlist,
  validateWaitlist,
  type WaitlistApiResponse,
} from '../../shared/waitlist.js';
import { answerMatches, readToken } from '../challenge.js';
import { clientIp, json, parseBody, type Req, type Res } from '../http.js';
import { hashIp } from '../ip.js';
import type { Mailer } from '../mailer.js';
import type { NonceStore } from '../nonces.js';
import type { Limiter } from '../ratelimit.js';
import { confirmationMessage, ownerAlertMessage } from './emails.js';
import type { WaitlistStore } from './store.js';

export interface WaitlistDeps {
  store: WaitlistStore;
  limiter: Limiter;
  nonces: NonceStore;
  mailer: Mailer | null;
  now: () => number;
  config: {
    ipSalt: string;
    challengeSecret: string;
    /** Owner alert sender. */
    mailFrom: string;
    /** Confirmation sender; defaults to mailFrom. */
    confirmationFrom?: string;
    ownerTo: string;
    replyTo: string;
    postalAddress: string;
    siteOrigin: string;
  };
  log?: (...a: unknown[]) => void;
}

const reply = (status: number, body: WaitlistApiResponse): Res => json(status, body);

const errorKind = (err: unknown): unknown => {
  const e = err as { statusCode?: number; code?: string; name?: string } | null | undefined;
  return e?.statusCode ?? e?.code ?? e?.name;
};

export async function handleWaitlist(req: Req, deps: WaitlistDeps): Promise<Res> {
  // Oversized bodies (req.tooLarge) are rejected with 413 by the entry point (index.ts) before this runs.
  if (req.method !== 'POST') return reply(405, { ok: false, error: 'invalid' });
  const reject = (reason: string): void => deps.log?.(`waitlist: rejected ${reason}`);
  const input = parseBody({ contentType: req.headers?.['content-type'], text: req.text });
  if (isHoneypotFilled(input)) {
    reject('honeypot');
    return reply(200, { ok: true });
  }
  const { config } = deps;
  if (!(await deps.limiter.check(`w:${hashIp(clientIp(req.headers), config.ipSalt)}`))) {
    reject('rate_limited');
    return reply(429, { ok: false, error: 'rate_limited' });
  }
  const v = validateWaitlist(input);
  if (!v.ok) {
    reject('invalid');
    return reply(400, { ok: false, error: 'invalid', fields: v.errors });
  }
  const secret = config.challengeSecret;
  const token = readToken({ secret, token: input[CHALLENGE_TOKEN_FIELD], now: deps.now() });
  if (!token.ok) {
    reject(token.reason);
    return reply(400, { ok: false, error: 'invalid', fields: { challenge: 'expired' } });
  }
  const answer = input[CHALLENGE_ANSWER_FIELD];
  if (parseChallengeAnswer(answer) === null) {
    reject('challenge_answer_missing');
    return reply(400, { ok: false, error: 'invalid', fields: { challenge: 'required' } });
  }
  const consumed = await deps.nonces.consume(token.nonce, token.expiresAt);
  if (consumed === 'reused') {
    reject('challenge_reused');
    return reply(400, { ok: false, error: 'invalid', fields: { challenge: 'expired' } });
  }
  if (consumed === 'error') reject('nonce_store_error'); // fail open
  if (!answerMatches({ secret, nonce: token.nonce, answerHash: token.answerHash, answer })) {
    reject('challenge_wrong');
    return reply(400, { ok: false, error: 'invalid', fields: { challenge: 'invalid' } });
  }

  let saved: Awaited<ReturnType<WaitlistStore['upsertSignup']>>;
  try {
    saved = await deps.store.upsertSignup(v.value, scoreWaitlist(v.value), new Date(deps.now()).toISOString());
  } catch (err) {
    deps.log?.('waitlist: store failed', errorKind(err));
    return reply(500, { ok: false, error: 'server' });
  }

  // The entry is stored: mail is best effort from here on.
  const { entry, existed } = saved;
  const { mailer } = deps;
  if (!mailer) {
    deps.log?.('waitlist: mail not configured');
    return reply(200, { ok: true });
  }
  // Confirm only the first sign-up, so resubmissions cannot be used to mail an address repeatedly. Of concurrent first
  // sign-ups only the one whose create succeeded has existed=false; the others got a 409 and count as repeats.
  if (!existed) {
    try {
      const { replyTo, postalAddress, siteOrigin } = config;
      const from = config.confirmationFrom ?? config.mailFrom;
      await mailer.send(confirmationMessage({ from, replyTo, postalAddress, siteOrigin, entry }));
    } catch (err) {
      deps.log?.('waitlist: confirmation failed', errorKind(err));
    }
  }
  try {
    await mailer.send(ownerAlertMessage({ from: config.mailFrom, to: config.ownerTo, entry, existed }));
  } catch (err) {
    deps.log?.('waitlist: owner alert failed', errorKind(err));
  }
  return reply(200, { ok: true });
}
