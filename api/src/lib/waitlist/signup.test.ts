import { describe, expect, it } from 'vitest';
import type { EmailMessage } from '@azure/communication-email';
import { CHALLENGE_LIMITS } from '../../shared/contract.js';
import { HONEYPOT_FIELD } from '../../shared/waitlist.js';
import { createChallenge } from '../challenge.js';
import { MailThrottledError } from '../mailer.js';
import { handleWaitlist, type WaitlistDeps } from './signup.js';
import { createWaitlistStore, type Entity } from './store.js';

const SECRET = 'test-secret';
const IP = '203.0.113.7';
const NOW = Date.parse('2026-01-01T00:00:00Z');

function token(issuedAt = NOW - 5000) {
  // randomInt always returns its minimum: "1 plus 1" (answer 2).
  return createChallenge({ secret: SECRET, now: issuedAt, randomInt: (min) => min, nonce: () => 'nonce-nonce-nonce-1' }).token;
}

const sample = {
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  orgType: 'biz_51_500',
  agentStage: 'team_no_rules',
  tools: ['claude_code', 'azure'],
  help: 'adoption_sprint',
  goal: 'Automate the release checklist',
  consent: true,
  challengeToken: token(),
  challengeAnswer: '2',
};

function setup() {
  const rows = new Map<string, Entity>();
  const sends: EmailMessage[] = [];
  const logs: unknown[][] = [];
  const keys: string[] = [];
  const creates: string[] = [];
  const store = createWaitlistStore({
    table: {
      createEntity(e) {
        creates.push(String(e.rowKey));
        if (rows.has(String(e.rowKey))) return Promise.reject(Object.assign(new Error('conflict'), { statusCode: 409 }));
        rows.set(String(e.rowKey), e);
        return Promise.resolve();
      },
      deleteEntity(_pk, rk) {
        rows.delete(String(rk));
        return Promise.resolve();
      },
      getEntity(_pk, rk) {
        const e = rows.get(rk);
        if (!e) return Promise.reject(Object.assign(new Error('nf'), { statusCode: 404 }));
        return Promise.resolve(e);
      },
      upsertEntity(e) {
        rows.set(String(e.rowKey), e);
        return Promise.resolve();
      },
      async *listEntities() {},
    },
  });
  const deps: WaitlistDeps = {
    store,
    limiter: {
      check(key) {
        keys.push(key);
        return Promise.resolve(true);
      },
    },
    nonces: { consume: () => Promise.resolve('fresh') },
    mailer: {
      send(m) {
        sends.push(m);
        return Promise.resolve();
      },
    },
    now: () => NOW,
    config: {
      ipSalt: 'salt',
      challengeSecret: SECRET,
      mailFrom: 'from@x.test',
      confirmationFrom: 'hello@x.test',
      ownerTo: 'owner@x.test',
      replyTo: 'reply@x.test',
      postalAddress: 'PO 1',
      siteOrigin: 'https://s.test',
    },
    log: (...a) => logs.push(a),
  };
  return { deps, rows, sends, logs, keys, creates };
}

const post = (body: unknown, method = 'POST') => ({
  method,
  headers: { 'content-type': 'application/json', 'x-azure-clientip': IP },
  text: JSON.stringify(body),
});

describe('handleWaitlist', () => {
  it('stores the scored sign-up and sends both emails', async () => {
    const { deps, rows, sends, keys } = setup();
    const res = await handleWaitlist(post(sample), deps);
    expect(res).toMatchObject({ status: 200, jsonBody: { ok: true } });
    expect([...rows.values()]).toEqual([expect.objectContaining({ email: sample.email, score: 10, tier: 'hot', submissions: 1 })]);
    expect(sends.map((m) => [m.senderAddress, m.recipients.to?.[0]?.address])).toEqual([
      ['hello@x.test', sample.email],
      ['from@x.test', 'owner@x.test'],
    ]);
    expect(keys[0]).toMatch(/^w:[0-9a-f]{64}$/);
  });

  it('sends no second confirmation on resubmission', async () => {
    const { deps, rows, sends } = setup();
    await handleWaitlist(post(sample), deps);
    sends.length = 0;
    const res = await handleWaitlist(post(sample), deps);
    expect(res.status).toBe(200);
    expect([...rows.values()]).toEqual([expect.objectContaining({ submissions: 2 })]);
    expect(sends.map((m) => m.recipients.to?.[0]?.address)).toEqual(['owner@x.test']);
    expect(sends[0]?.content.subject).toMatch(/^Updated: \[waitlist\]/);
  });

  it('sends one confirmation for two concurrent first sign-ups', async () => {
    const { deps, rows, sends, creates } = setup();
    const results = await Promise.all([handleWaitlist(post(sample), deps), handleWaitlist(post(sample), deps)]);
    expect(creates).toHaveLength(2); // both read "no row" before either wrote; the second create got 409
    expect(results.map((r) => r.status)).toEqual([200, 200]);
    expect(sends.filter((m) => m.recipients.to?.[0]?.address === sample.email)).toHaveLength(1);
    expect([...rows.values()]).toEqual([expect.objectContaining({ submissions: 2 })]);
  });

  it('rejects a non-POST with 405', async () => {
    const { deps, rows } = setup();
    expect((await handleWaitlist(post(sample, 'GET'), deps)).status).toBe(405);
    expect(rows.size).toBe(0);
  });

  it('accepts a honeypot post without storing or mailing', async () => {
    const { deps, rows, sends, logs } = setup();
    const res = await handleWaitlist(post({ ...sample, [HONEYPOT_FIELD]: 'bot' }), deps);
    expect(res).toMatchObject({ status: 200, jsonBody: { ok: true } });
    expect(rows.size).toBe(0);
    expect(sends).toHaveLength(0);
    expect(logs).toEqual([['waitlist: rejected honeypot']]);
  });

  it('answers 429 when rate limited', async () => {
    const { deps, rows } = setup();
    deps.limiter = { check: () => Promise.resolve(false) };
    const res = await handleWaitlist(post(sample), deps);
    expect(res).toMatchObject({ status: 429, jsonBody: { ok: false, error: 'rate_limited' } });
    expect(rows.size).toBe(0);
  });

  it.each([
    ['consent', { consent: undefined }, 'required'],
    ['email', { email: 'nope' }, 'invalid'],
    ['tools', { tools: [] }, 'required'],
  ])('answers 400 for a bad %s', async (field, patch, code) => {
    const { deps, rows } = setup();
    const res = await handleWaitlist(post({ ...sample, ...patch }), deps);
    expect(res).toMatchObject({ status: 400, jsonBody: { ok: false, error: 'invalid', fields: { [field]: code } } });
    expect(rows.size).toBe(0);
  });

  it.each([
    ['bad token', { challengeToken: 'x.y' }, 'fresh', 'expired'],
    ['expired token', { challengeToken: token(NOW - CHALLENGE_LIMITS.maxAgeMs - 1) }, 'fresh', 'expired'],
    ['missing answer', { challengeAnswer: '' }, 'fresh', 'required'],
    ['reused nonce', {}, 'reused', 'expired'],
    ['wrong answer', { challengeAnswer: '3' }, 'fresh', 'invalid'],
  ] as const)('answers 400 for a %s', async (_label, patch, consumed, code) => {
    const { deps, rows, sends } = setup();
    deps.nonces = { consume: () => Promise.resolve(consumed) };
    const res = await handleWaitlist(post({ ...sample, ...patch }), deps);
    expect(res).toMatchObject({ status: 400, jsonBody: { fields: { challenge: code } } });
    expect(rows.size).toBe(0);
    expect(sends).toHaveLength(0);
  });

  it('fails open on a nonce store error', async () => {
    const { deps, rows } = setup();
    deps.nonces = { consume: () => Promise.resolve('error') };
    expect((await handleWaitlist(post(sample), deps)).status).toBe(200);
    expect(rows.size).toBe(1);
  });

  it.each([new Error('down'), new MailThrottledError()])('keeps the entry and answers 200 when mail throws %s', async (err) => {
    const { deps, rows } = setup();
    let attempts = 0;
    deps.mailer = {
      send() {
        attempts += 1;
        return Promise.reject(err);
      },
    };
    expect((await handleWaitlist(post(sample), deps)).status).toBe(200);
    expect(rows.size).toBe(1);
    expect(attempts).toBe(2);
  });

  it('answers 200 when mail is not configured', async () => {
    const { deps, rows, logs } = setup();
    deps.mailer = null;
    expect((await handleWaitlist(post(sample), deps)).status).toBe(200);
    expect(rows.size).toBe(1);
    expect(logs).toContainEqual(['waitlist: mail not configured']);
  });

  it('answers 500 and sends nothing when the store throws', async () => {
    const { deps, sends } = setup();
    deps.store.upsertSignup = () => Promise.reject(Object.assign(new Error(sample.email), { statusCode: 503 }));
    const res = await handleWaitlist(post(sample), deps);
    expect(res).toMatchObject({ status: 500, jsonBody: { ok: false, error: 'server' } });
    expect(sends).toHaveLength(0);
  });

  it('never logs sign-up data, the token or the IP', async () => {
    const { deps, logs } = setup();
    const leak = () => Promise.reject(new Error(`${sample.name} ${sample.email} ${sample.goal} ${IP}`));
    const run = (patch: object = {}) => handleWaitlist(post({ ...sample, ...patch }), deps);
    await run(); // success
    await run({ [HONEYPOT_FIELD]: 'bot' });
    await run({ consent: false });
    await run({ challengeAnswer: '3' });
    deps.mailer = { send: leak };
    await run({ email: 'ada@other.test' }); // mail failure on a first sign-up
    deps.store.upsertSignup = leak;
    await run();
    const text = JSON.stringify(logs);
    for (const reason of ['honeypot', 'invalid', 'challenge_wrong', 'confirmation failed', 'owner alert failed', 'store failed']) {
      expect(text).toContain(reason);
    }
    for (const secret of [sample.name, sample.email, 'ada@other.test', sample.goal, sample.challengeToken, IP]) {
      expect(text).not.toContain(secret);
    }
  });
});
