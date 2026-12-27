import { afterEach, describe, expect, it, vi } from 'vitest';
import { STATUS } from '../shared/contract.js';
import { createChallenge } from './challenge.js';
import { handleChallenge, handleContact, type ContactDeps } from './handlers.js';
import type { ConsumeResult } from './nonces.js';
import { MailThrottledError } from './mailer.js';
import type { Req } from './http.js';
import type { EmailMessage } from '@azure/communication-email';

const NAME = 'Zed Visitor';
const EMAIL = 'zed.visitor@example.org';
const COMPANY = 'Zedcorp';
const MESSAGE = 'Hello there, I would like a consultation please.';
const IP = '203.0.113.77';
const SECRET = 'test-secret';
const NOW = 1_800_000_000_000;
const NONCE = 'abcdefghij0123456789';

function solve(question: string): number {
  const m = /What is (\d+) (plus|minus) (\d+)\?/.exec(question)!;
  return m[2] === 'plus' ? Number(m[1]) + Number(m[3]) : Number(m[1]) - Number(m[3]);
}
/** A real signed challenge issued `ageMs` before NOW, plus its correct answer. */
function challenge(ageMs = 5000, secret = SECRET) {
  const c = createChallenge({ secret, now: NOW - ageMs, nonce: () => NONCE });
  return { token: c.token, answer: String(solve(c.question)) };
}
const ch = challenge();
const solved = { challengeToken: ch.token, challengeAnswer: ch.answer };
const valid = { name: NAME, email: EMAIL, company: COMPANY, topic: 'copilot', message: MESSAGE, ...solved };

function setup(over: Partial<{ allow: boolean; send: () => Promise<void>; consume: ConsumeResult }> = {}) {
  const log = vi.fn();
  const limiter = { check: vi.fn(() => Promise.resolve(over.allow ?? true)) };
  const mailer = { send: vi.fn(over.send ?? (() => Promise.resolve(undefined))) };
  const nonces = { consume: vi.fn((): Promise<ConsumeResult> => Promise.resolve(over.consume ?? 'fresh')) };
  const deps: ContactDeps = {
    mailer,
    limiter,
    nonces,
    now: () => NOW,
    config: { mailFrom: 'f@x.com', contactTo: 't@x.com', ipSalt: 'salt', challengeSecret: SECRET },
    log,
  };
  return { deps, log, limiter, mailer, nonces };
}
const jsonReq = (body: unknown, method = 'POST'): Req => ({
  method,
  headers: { accept: 'application/json', 'content-type': 'application/json', 'x-azure-clientip': IP },
  text: JSON.stringify(body),
});
const formReq = (body: Record<string, string>): Req => ({
  method: 'POST',
  headers: { accept: 'text/html', 'content-type': 'application/x-www-form-urlencoded', 'x-azure-clientip': IP },
  text: new URLSearchParams(body).toString(),
});

describe('handleContact', () => {
  it('405 for non-POST', async () => {
    const s = setup();
    const r = await handleContact(jsonReq(valid, 'GET'), s.deps);
    expect(r).toMatchObject({ status: 405, jsonBody: { ok: false, error: 'invalid' } });
    expect(s.mailer.send).not.toHaveBeenCalled();
  });
  it('honeypot: silent success, no limiter, no send', async () => {
    const s = setup();
    const j = await handleContact(jsonReq({ ...valid, kdc_hp: 'bot' }), s.deps);
    expect(j).toMatchObject({ status: 200, jsonBody: { ok: true } });
    const f = await handleContact(formReq({ ...valid, kdc_hp: 'bot' }), s.deps);
    expect(f).toMatchObject({ status: 303, headers: { Location: STATUS.sent.path } });
    expect(s.limiter.check).not.toHaveBeenCalled();
    expect(s.mailer.send).not.toHaveBeenCalled();
    expect(s.nonces.consume).not.toHaveBeenCalled();
    expect(s.log).toHaveBeenCalledWith('contact: rejected', 'honeypot');
  });
  it('rate limited uses hashed key and returns 429 / redirect', async () => {
    const s = setup({ allow: false });
    const r = await handleContact(jsonReq(valid), s.deps);
    expect(r).toMatchObject({ status: 429, jsonBody: { ok: false, error: 'rate_limited' } });
    const key = (s.limiter.check.mock.calls[0] as unknown as [string])[0];
    expect(key).toMatch(/^c:[0-9a-f]{64}$/);
    expect(key).not.toContain(IP);
    expect(s.mailer.send).not.toHaveBeenCalled();
    expect(s.nonces.consume).not.toHaveBeenCalled();
    expect(s.log).toHaveBeenCalledWith('contact: rejected', 'rate_limited');
    expect(await handleContact(formReq(valid), s.deps)).toMatchObject({ status: 303, headers: { Location: STATUS.error.path } });
  });
  it('400 invalid with fields; redirect for forms', async () => {
    const s = setup();
    const r = await handleContact(jsonReq({ ...valid, email: 'nope', message: 'x' }), s.deps);
    expect(r.status).toBe(400);
    expect(r.jsonBody).toMatchObject({ ok: false, error: 'invalid', fields: { email: 'invalid', message: 'too_short' } });
    expect(s.mailer.send).not.toHaveBeenCalled();
    expect(s.nonces.consume).not.toHaveBeenCalled();
    expect(s.log).toHaveBeenCalledWith('contact: rejected', 'invalid');
    expect(await handleContact(formReq({ name: '' }), s.deps)).toMatchObject({ status: 303, headers: { Location: STATUS.error.path } });
  });
  it('malformed body is a validation failure', async () => {
    const s = setup();
    const r = await handleContact(
      { method: 'POST', headers: { accept: 'application/json', 'content-type': 'application/json' }, text: '{bad' },
      s.deps,
    );
    expect(r.status).toBe(400);
  });
  it('throttled send -> 429', async () => {
    const s = setup({
      send: () => {
        return Promise.reject(new MailThrottledError());
      },
    });
    expect(await handleContact(jsonReq(valid), s.deps)).toMatchObject({ status: 429, jsonBody: { error: 'rate_limited' } });
    expect(s.mailer.send).toHaveBeenCalledTimes(1);
  });
  it('failed send -> 500 and logs only the code', async () => {
    const s = setup({
      send: () => {
        return Promise.reject(Object.assign(new Error(`${EMAIL} ${MESSAGE}`), { statusCode: 503 }));
      },
    });
    expect(await handleContact(jsonReq(valid), s.deps)).toMatchObject({ status: 500, jsonBody: { ok: false, error: 'server' } });
    expect(s.log).toHaveBeenCalledWith('contact: send failed', 503);
    expect(await handleContact(formReq(valid), s.deps)).toMatchObject({ status: 303, headers: { Location: STATUS.error.path } });
  });
  it('success JSON: one send with reply-to', async () => {
    const s = setup();
    expect(await handleContact(jsonReq(valid), s.deps)).toMatchObject({ status: 200, jsonBody: { ok: true } });
    expect(s.mailer.send).toHaveBeenCalledTimes(1);
    const m = (s.mailer.send.mock.calls[0] as unknown as [EmailMessage])[0];
    expect(m.replyTo?.[0]?.address).toBe(EMAIL);
    expect(m.recipients.to?.[0]?.address).toBe('t@x.com');
    expect(m.senderAddress).toBe('f@x.com');
  });
  it('success form: 303 to thank-you', async () => {
    const s = setup();
    expect(await handleContact(formReq(valid), s.deps)).toMatchObject({ status: 303, headers: { Location: STATUS.sent.path } });
    expect(s.mailer.send).toHaveBeenCalledTimes(1);
  });
  it('never logs name, email, message, company or ip', async () => {
    const s = setup({
      send: () => {
        return Promise.reject(Object.assign(new Error(`${NAME} ${EMAIL}`), { code: 'Boom' }));
      },
    });
    await handleContact(jsonReq(valid), s.deps);
    await handleContact(jsonReq({ ...valid, email: 'bad' }), s.deps);
    const logged = JSON.stringify(s.log.mock.calls);
    for (const secret of [NAME, EMAIL, MESSAGE, COMPANY, IP]) expect(logged).not.toContain(secret);
  });

  describe('challenge enforcement (steps 5-9)', () => {
    const noMail = (s: ReturnType<typeof setup>) => expect(s.mailer.send).not.toHaveBeenCalled();
    const rejected = (s: ReturnType<typeof setup>, reason: string) =>
      expect(s.log.mock.calls.filter((c) => c[0] === 'contact: rejected')).toEqual([['contact: rejected', reason]]);

    it('missing token -> 400 challenge expired, reason challenge_missing, nonce untouched', async () => {
      const s = setup();
      const r = await handleContact(jsonReq({ ...valid, challengeToken: undefined }), s.deps);
      expect(r).toMatchObject({ status: 400, jsonBody: { ok: false, error: 'invalid', fields: { challenge: 'expired' } } });
      rejected(s, 'challenge_missing');
      expect(s.nonces.consume).not.toHaveBeenCalled();
      noMail(s);
    });
    it('forged token -> challenge_bad_token', async () => {
      const s = setup();
      const bad = challenge(5000, 'other-secret');
      const r = await handleContact(jsonReq({ ...valid, challengeToken: bad.token }), s.deps);
      expect(r).toMatchObject({ status: 400, jsonBody: { fields: { challenge: 'expired' } } });
      rejected(s, 'challenge_bad_token');
      expect(s.nonces.consume).not.toHaveBeenCalled();
      noMail(s);
    });
    it('empty configured secret rejects every token', async () => {
      const s = setup();
      s.deps.config.challengeSecret = '';
      const r = await handleContact(jsonReq(valid), s.deps);
      expect(r).toMatchObject({ status: 400, jsonBody: { fields: { challenge: 'expired' } } });
      rejected(s, 'challenge_bad_token');
      noMail(s);
    });
    it('too fast token -> challenge_too_fast, nonce untouched', async () => {
      const s = setup();
      const f = challenge(1000);
      const r = await handleContact(jsonReq({ ...valid, challengeToken: f.token, challengeAnswer: f.answer }), s.deps);
      expect(r).toMatchObject({ status: 400, jsonBody: { fields: { challenge: 'expired' } } });
      rejected(s, 'challenge_too_fast');
      expect(s.nonces.consume).not.toHaveBeenCalled();
      noMail(s);
    });
    it('stale token -> challenge_stale, nonce untouched', async () => {
      const s = setup();
      const f = challenge(7_200_001);
      const r = await handleContact(jsonReq({ ...valid, challengeToken: f.token, challengeAnswer: f.answer }), s.deps);
      expect(r).toMatchObject({ status: 400, jsonBody: { fields: { challenge: 'expired' } } });
      rejected(s, 'challenge_stale');
      expect(s.nonces.consume).not.toHaveBeenCalled();
      noMail(s);
    });
    it('missing answer -> challenge required, nonce not consumed', async () => {
      const s = setup();
      for (const a of [undefined, '', 'abc']) {
        const r = await handleContact(jsonReq({ ...valid, challengeAnswer: a }), s.deps);
        expect(r).toMatchObject({ status: 400, jsonBody: { ok: false, error: 'invalid', fields: { challenge: 'required' } } });
      }
      expect(s.log).toHaveBeenCalledWith('contact: rejected', 'challenge_answer_missing');
      expect(s.nonces.consume).not.toHaveBeenCalled();
      noMail(s);
    });
    it('reused nonce -> challenge expired, reason challenge_reused', async () => {
      const s = setup({ consume: 'reused' });
      const r = await handleContact(jsonReq(valid), s.deps);
      expect(r).toMatchObject({ status: 400, jsonBody: { fields: { challenge: 'expired' } } });
      rejected(s, 'challenge_reused');
      expect(s.nonces.consume).toHaveBeenCalledWith(NONCE, NOW - 5000 + 7_200_000);
      noMail(s);
    });
    it('wrong answer -> challenge invalid, nonce consumed', async () => {
      const s = setup();
      const r = await handleContact(jsonReq({ ...valid, challengeAnswer: String(Number(ch.answer) + 1) }), s.deps);
      expect(r).toMatchObject({ status: 400, jsonBody: { fields: { challenge: 'invalid' } } });
      rejected(s, 'challenge_wrong');
      expect(s.nonces.consume).toHaveBeenCalledTimes(1);
      noMail(s);
    });
    it('numeric JSON answer is accepted', async () => {
      const s = setup();
      expect(await handleContact(jsonReq({ ...valid, challengeAnswer: Number(ch.answer) }), s.deps)).toMatchObject({ status: 200 });
      expect(s.mailer.send).toHaveBeenCalledTimes(1);
    });
    it.each([
      ['spam_markup', { message: 'Please see <a href="x">this</a> offer, thanks a lot.' }],
      ['spam_link_in_name', { name: 'http://spam.example' }],
      ['spam_links', { message: 'http://a.example http://b.example http://c.example please' }],
    ])('spam heuristic %s -> fake success, no mail, nonce consumed', async (reason, over) => {
      const s = setup();
      expect(await handleContact(jsonReq({ ...valid, ...over }), s.deps)).toMatchObject({ status: 200, jsonBody: { ok: true } });
      expect(await handleContact(formReq({ ...valid, ...over }), s.deps)).toMatchObject({
        status: 303,
        headers: { Location: STATUS.sent.path },
      });
      expect(s.log).toHaveBeenCalledWith('contact: rejected', reason);
      expect(s.nonces.consume).toHaveBeenCalledTimes(2);
      noMail(s);
    });
    it('nonce store error fails open: logs nonce_store_error and still sends', async () => {
      const s = setup({ consume: 'error' });
      expect(await handleContact(jsonReq(valid), s.deps)).toMatchObject({ status: 200, jsonBody: { ok: true } });
      rejected(s, 'nonce_store_error');
      expect(s.mailer.send).toHaveBeenCalledTimes(1);
    });
    it('nonce store error does not bypass a wrong answer', async () => {
      const s = setup({ consume: 'error' });
      const r = await handleContact(jsonReq({ ...valid, challengeAnswer: String(Number(ch.answer) + 1) }), s.deps);
      expect(r).toMatchObject({ status: 400, jsonBody: { fields: { challenge: 'invalid' } } });
      noMail(s);
    });
    it('step ordering: invalid fields with a bad token report field errors, not the challenge', async () => {
      const s = setup();
      const r = await handleContact(jsonReq({ ...valid, email: 'nope', challengeToken: 'junk' }), s.deps);
      expect(r.jsonBody).toMatchObject({ error: 'invalid', fields: { email: 'invalid' } });
      expect((r.jsonBody as { fields: Record<string, string> }).fields.challenge).toBeUndefined();
      rejected(s, 'invalid');
    });
    it('step ordering: a bad token wins over a missing answer; spam is checked after the answer', async () => {
      const s = setup();
      const r = await handleContact(jsonReq({ ...valid, challengeToken: 'junk', challengeAnswer: undefined }), s.deps);
      expect(r.jsonBody).toMatchObject({ fields: { challenge: 'expired' } });
      const s2 = setup();
      const r2 = await handleContact(
        jsonReq({
          ...valid,
          message: 'http://a.example http://b.example http://c.example',
          challengeAnswer: '0' === ch.answer ? '1' : '0',
        }),
        s2.deps,
      );
      expect(r2).toMatchObject({ status: 400, jsonBody: { fields: { challenge: 'invalid' } } });
    });
    it.each([
      ['no token', { challengeToken: undefined }],
      ['too fast', { challengeToken: challenge(1000).token }],
      ['no answer', { challengeAnswer: undefined }],
    ])('no-JS form post with %s redirects to the error page', async (_n, over) => {
      const s = setup();
      const body = Object.fromEntries(Object.entries({ ...valid, ...over }).filter(([, v]) => v !== undefined)) as Record<string, string>;
      expect(await handleContact(formReq(body), s.deps)).toMatchObject({ status: 303, headers: { Location: STATUS.error.path } });
      noMail(s);
    });
    it('reused / wrong no-JS posts redirect to the error page', async () => {
      expect(await handleContact(formReq(valid), setup({ consume: 'reused' }).deps)).toMatchObject({
        status: 303,
        headers: { Location: STATUS.error.path },
      });
      expect(await handleContact(formReq({ ...valid, challengeAnswer: '999' }), setup().deps)).toMatchObject({
        status: 303,
        headers: { Location: STATUS.error.path },
      });
    });
    it('rejection logs carry no PII, token, nonce or answer', async () => {
      const s = setup({ consume: 'error' });
      await handleContact(jsonReq({ ...valid, challengeAnswer: '999' }), s.deps);
      await handleContact(jsonReq({ ...valid, challengeToken: 'junk' }), s.deps);
      await handleContact(jsonReq({ ...valid, message: 'http://a.example http://b.example http://c.example' }), s.deps);
      const logged = JSON.stringify(s.log.mock.calls);
      // '999' is the answer submitted above.
      for (const secret of [NAME, EMAIL, MESSAGE, COMPANY, IP, ch.token, NONCE, 'junk', '999']) expect(logged).not.toContain(secret);
    });
  });
});

describe('handleContact inquiry recording', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  function recording(impl: () => Promise<unknown> = () => Promise.resolve('created'), over: Parameters<typeof setup>[0] = {}) {
    const s = setup(over);
    const record = vi.fn(impl);
    s.deps.recordInquiry = record;
    return { ...s, record };
  }

  it('records the validated inquiry once, after the send', async () => {
    const s = recording();
    await handleContact(jsonReq(valid), s.deps);
    expect(s.record.mock.calls).toEqual([
      [{ name: NAME, email: EMAIL, company: COMPANY, topic: 'copilot', message: MESSAGE }, new Date(NOW).toISOString()],
    ]);
    expect(s.record.mock.invocationCallOrder[0]!).toBeGreaterThan(s.mailer.send.mock.invocationCallOrder[0]!);
  });

  it.each([
    ['honeypot', { kdc_hp: 'bot' }, {}],
    ['spam', { message: 'http://a.example http://b.example http://c.example please' }, {}],
    ['invalid', { email: 'nope' }, {}],
    ['wrong answer', { challengeAnswer: '999' }, {}],
    ['reused challenge', {}, { consume: 'reused' as const }],
    ['rate limited', {}, { allow: false }],
    [
      'send failure',
      {},
      {
        send: () => {
          return Promise.reject(new Error('down'));
        },
      },
    ],
    [
      'throttled send',
      {},
      {
        send: () => {
          return Promise.reject(new MailThrottledError());
        },
      },
    ],
  ])('does not record on %s', async (_n, body, over) => {
    const s = recording(undefined, over);
    await handleContact(jsonReq({ ...valid, ...body }), s.deps);
    expect(s.record).not.toHaveBeenCalled();
  });

  it('a rejected recording logs only the error kind and answers like a success', async () => {
    const s = recording(() => {
      return Promise.reject(Object.assign(new Error(`${NAME} ${EMAIL} ${MESSAGE}`), { statusCode: 503 }));
    });
    for (const req of [jsonReq(valid), formReq(valid)]) {
      expect(await handleContact(req, s.deps)).toStrictEqual(await handleContact(req, setup().deps));
    }
    expect(s.log.mock.calls).toEqual([['inquiry failed: 503'], ['inquiry failed: 503']]);
  });

  it('stops waiting after 2000 ms, logs the timeout and answers like a success', async () => {
    const expected = await handleContact(jsonReq(valid), setup().deps);
    vi.useFakeTimers();
    const s = recording(() => new Promise(() => {}));
    let res: unknown;
    void handleContact(jsonReq(valid), s.deps).then((r) => (res = r));
    await vi.advanceTimersByTimeAsync(1999);
    expect(s.record).toHaveBeenCalledTimes(1);
    expect(res).toBeUndefined();
    await vi.advanceTimersByTimeAsync(1);
    expect(res).toStrictEqual(expected);
    expect(s.log.mock.calls).toEqual([['inquiry timeout']]);
  });

  it('clears the timer when recording finishes in time', async () => {
    vi.useFakeTimers();
    const s = recording();
    await handleContact(jsonReq(valid), s.deps);
    expect(vi.getTimerCount()).toBe(0);
    expect(s.log).not.toHaveBeenCalled();
  });
});

describe('handleChallenge', () => {
  const deps = { secret: SECRET, now: () => NOW };
  it('GET returns a fresh signed question with no-store headers', () => {
    const r = handleChallenge({ method: 'GET', headers: {} }, deps);
    expect(r.status).toBe(200);
    expect(r.headers).toEqual({ 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    const body = r.jsonBody as { question: string; token: string };
    expect(body.question).toMatch(/^What is \d+ (plus|minus) \d+\?$/);
    expect(body.token.length).toBeGreaterThan(20);
  });
  it('405 for non-GET', () => {
    expect(handleChallenge({ method: 'POST', headers: {} }, deps)).toMatchObject({
      status: 405,
      jsonBody: { ok: false, error: 'invalid' },
    });
  });
});
