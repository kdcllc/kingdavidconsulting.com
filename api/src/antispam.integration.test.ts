// End-to-end anti-spam tests through the real Functions entry point (api/src/index.ts).
// Only the Azure SDKs are mocked, with in-memory fakes.
import type { EmailMessage } from '@azure/communication-email';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createChallenge } from './lib/challenge.js';

type Res = { status: number; headers?: Record<string, string>; jsonBody?: unknown };
type Handler = (req: unknown, ctx: unknown) => Promise<Res>;

const ENV = {
  ACS_CONNECTION_STRING: 'endpoint=https://acs.invalid/;accesskey=x',
  STORAGE_CONNECTION_STRING: 'UseDevelopmentStorage=true',
  MAIL_FROM: 'DoNotReply@example.test',
  CONTACT_TO: 'inbox@example.test',
  IP_HASH_SALT: 'salt',
  CHALLENGE_SECRET: 'antispam-secret',
};

const EMAIL = 'secret.sender@example.com';
const MESSAGE = 'Please call me about the confidential migration project.';
const base = { name: 'Ada Lovelace', email: EMAIL, topic: 'copilot', message: MESSAGE };

const SECOND = 1000;
const MIN_AGE = 3 * SECOND;
const MAX_AGE = 2 * 60 * 60 * SECOND;

let sends: EmailMessage[];
let contactHandler: Handler;
let challengeHandler: Handler;
let log: ReturnType<typeof vi.fn<(...a: unknown[]) => void>>;

const getReq = () => ({ method: 'GET', headers: new Headers({ accept: 'application/json' }), text: () => Promise.resolve('') });
const post = (body: string, contentType: string, accept: string, ip: string) => ({
  method: 'POST',
  headers: new Headers({ 'content-type': contentType, accept, 'x-azure-clientip': ip }),
  text: () => Promise.resolve(body),
});
let ipCounter = 0;
const nextIp = () => `203.0.113.${(ipCounter += 1)}`;
const postJson = (b: unknown) => post(JSON.stringify(b), 'application/json', 'application/json', nextIp());
const send = (b: unknown) => contactHandler(postJson(b), { log });

const solve = (q: string): string => {
  const m = /What is (\d+) (plus|minus) (\d+)\?/.exec(q);
  if (!m) throw new Error(`question wording changed: ${q}`);
  return String(m[2] === 'plus' ? Number(m[1]) + Number(m[3]) : Number(m[1]) - Number(m[3]));
};

/** Fetch a challenge through the real endpoint and solve it (no waiting). */
async function issue(): Promise<{ challengeToken: string; challengeAnswer: string }> {
  const res = await challengeHandler(getReq(), { log });
  expect(res.status).toBe(200);
  const b = res.jsonBody as { question: string; token: string };
  return { challengeToken: b.token, challengeAnswer: solve(b.question) };
}
const advance = (ms: number) => vi.setSystemTime(Date.now() + ms);

async function load(): Promise<void> {
  vi.resetModules();
  sends = [];
  const tables = new Map<string, Map<string, Record<string, unknown>>>();
  const table = (name: string) => {
    if (!tables.has(name)) tables.set(name, new Map());
    const rows = tables.get(name)!;
    const key = (pk: string, rk: string) => `${pk}|${rk}`;
    return {
      async createTable() {},
      createEntity(e: { partitionKey: string; rowKey: string }) {
        const k = key(e.partitionKey, e.rowKey);
        if (rows.has(k)) return Promise.reject(Object.assign(new Error('conflict'), { statusCode: 409 }));
        rows.set(k, e);
        return Promise.resolve();
      },
      getEntity(pk: string, rk: string) {
        const e = rows.get(key(pk, rk));
        if (!e) return Promise.reject(Object.assign(new Error('not found'), { statusCode: 404 }));
        return Promise.resolve(e);
      },
      upsertEntity(e: { partitionKey: string; rowKey: string }) {
        rows.set(key(e.partitionKey, e.rowKey), e);
        return Promise.resolve();
      },
      deleteEntity(pk: string, rk: string) {
        rows.delete(key(pk, rk));
        return Promise.resolve();
      },
      async *listEntities() {},
    };
  };
  vi.doMock('@azure/functions', () => ({
    app: {
      http: (name: string, opts: { handler: Handler }) => {
        if (name === 'challenge') challengeHandler = opts.handler;
        else if (name === 'contact') contactHandler = opts.handler;
      },
    },
  }));
  vi.doMock('@azure/communication-email', () => ({
    EmailClient: class {
      beginSend(message: EmailMessage) {
        sends.push(message);
        return Promise.resolve({});
      }
    },
  }));
  vi.doMock('@azure/data-tables', () => ({
    TableClient: { fromConnectionString: (_cs: string, name: string) => table(name) },
  }));
  await import('./index.js');
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-01-01T00:10:00Z'));
  Object.assign(process.env, ENV);
  log = vi.fn<(...a: unknown[]) => void>();
  await load();
});

afterEach(() => {
  vi.useRealTimers();
  vi.doUnmock('@azure/functions');
  vi.doUnmock('@azure/communication-email');
  vi.doUnmock('@azure/data-tables');
  for (const k of Object.keys(ENV)) delete process.env[k];
});

const reasons = () => log.mock.calls.filter((c) => c[0] === 'contact: rejected').map((c) => c[1]);

describe('challenge time-trap and token lifecycle', () => {
  it('accepts a solved challenge posted more than 3 s after issue and sends exactly one email', async () => {
    const c = await issue();
    advance(MIN_AGE + 1);
    const res = await send({ ...base, ...c });
    expect(res.status).toBe(200);
    expect(res.jsonBody).toEqual({ ok: true });
    expect(sends).toHaveLength(1);
  });

  it('rejects a solved challenge posted under 3 s after issue as expired and sends nothing', async () => {
    const c = await issue();
    advance(MIN_AGE - 1);
    const res = await send({ ...base, ...c });
    expect(res.status).toBe(400);
    expect(res.jsonBody).toMatchObject({ ok: false, error: 'invalid', fields: { challenge: 'expired' } });
    expect(sends).toHaveLength(0);
    expect(reasons()).toContain('challenge_too_fast');
  });

  it('rejects a solved challenge posted more than 2 h after issue as expired and sends nothing', async () => {
    const c = await issue();
    advance(MAX_AGE + 1);
    const res = await send({ ...base, ...c });
    expect(res.status).toBe(400);
    expect(res.jsonBody).toMatchObject({ ok: false, error: 'invalid', fields: { challenge: 'expired' } });
    expect(sends).toHaveLength(0);
    expect(reasons()).toContain('challenge_stale');
  });

  it('rejects a wrong answer as invalid, sends nothing, and burns the token so a retry is expired', async () => {
    const c = await issue();
    advance(MIN_AGE + 1);
    const wrong = await send({ ...base, ...c, challengeAnswer: String(Number(c.challengeAnswer) + 1) });
    expect(wrong.status).toBe(400);
    expect(wrong.jsonBody).toMatchObject({ fields: { challenge: 'invalid' } });
    expect(sends).toHaveLength(0);

    const retry = await send({ ...base, ...c });
    expect(retry.status).toBe(400);
    expect(retry.jsonBody).toMatchObject({ fields: { challenge: 'expired' } });
    expect(sends).toHaveLength(0);
    expect(reasons()).toEqual(['challenge_wrong', 'challenge_reused']);
  });

  it('rejects a blank answer as required without burning the token', async () => {
    const c = await issue();
    advance(MIN_AGE + 1);
    const blank = await send({ ...base, ...c, challengeAnswer: '' });
    expect(blank.status).toBe(400);
    expect(blank.jsonBody).toMatchObject({ fields: { challenge: 'required' } });
    expect(sends).toHaveLength(0);

    const again = await send({ ...base, ...c });
    expect(again.status).toBe(200);
    expect(again.jsonBody).toEqual({ ok: true });
    expect(sends).toHaveLength(1);
  });

  it('rejects a replayed token as expired and sends only the first email', async () => {
    const c = await issue();
    advance(MIN_AGE + 1);
    expect((await send({ ...base, ...c })).status).toBe(200);
    const replay = await send({ ...base, ...c });
    expect(replay.status).toBe(400);
    expect(replay.jsonBody).toMatchObject({ fields: { challenge: 'expired' } });
    expect(sends).toHaveLength(1);
    expect(reasons()).toContain('challenge_reused');
  });

  it('rejects a token signed with a different secret as expired', async () => {
    const forged = createChallenge({ secret: 'some-other-secret', now: Date.now() });
    advance(MIN_AGE + 1);
    const res = await send({ ...base, challengeToken: forged.token, challengeAnswer: solve(forged.question) });
    expect(res.status).toBe(400);
    expect(res.jsonBody).toMatchObject({ fields: { challenge: 'expired' } });
    expect(sends).toHaveLength(0);
    expect(reasons()).toEqual(['challenge_bad_token']);
  });
});

describe('content heuristics', () => {
  const solved = async () => {
    const c = await issue();
    advance(MIN_AGE + 1);
    return c;
  };

  it('silently accepts a message with 3 links without sending', async () => {
    const message = 'See https://a.example https://b.example https://c.example for details please.';
    const res = await send({ ...base, message, ...(await solved()) });
    expect(res.status).toBe(200);
    expect(res.jsonBody).toEqual({ ok: true });
    expect(sends).toHaveLength(0);
    expect(reasons()).toEqual(['spam_links']);
  });

  it('silently accepts a name containing a URL without sending', async () => {
    const res = await send({ ...base, name: 'Visit https://spam.example', ...(await solved()) });
    expect(res.status).toBe(200);
    expect(res.jsonBody).toEqual({ ok: true });
    expect(sends).toHaveLength(0);
    expect(reasons()).toEqual(['spam_link_in_name']);
  });

  it('silently accepts a message containing an <a href> tag without sending', async () => {
    const message = 'Hello <a href="https://spam.example">click here</a> for a great deal.';
    const res = await send({ ...base, message, ...(await solved()) });
    expect(res.status).toBe(200);
    expect(res.jsonBody).toEqual({ ok: true });
    expect(sends).toHaveLength(0);
    expect(reasons()).toEqual(['spam_markup']);
  });
});

describe('no-JS form post', () => {
  it('redirects a form-encoded POST without a token to the error page and sends nothing', async () => {
    const body = new URLSearchParams(base).toString();
    const res = await contactHandler(post(body, 'application/x-www-form-urlencoded', 'text/html', nextIp()), { log });
    expect(res.status).toBe(303);
    expect(res.headers?.Location).toBe('/contact/error');
    expect(sends).toHaveLength(0);
    expect(reasons()).toEqual(['challenge_missing']);
  });
});

describe('log hygiene', () => {
  it('logs reason codes and never the email, message, token, nonce or answer', async () => {
    const c = await issue();
    const payload = JSON.parse(Buffer.from(c.challengeToken.split('.')[0] ?? '', 'base64url').toString('utf8')) as { n: string };
    advance(MIN_AGE + 1);
    const wrong = String(Number(c.challengeAnswer) + 7);

    await send({ ...base, ...c, challengeAnswer: wrong }); // challenge_wrong
    await send({ ...base, ...c }); // challenge_reused
    await send({ ...base, message: 'a https://a.example https://b.example https://c.example', ...(await issue()) }); // too fast
    await send({ ...base }); // challenge_missing

    const codes = reasons();
    expect(codes).toEqual(expect.arrayContaining(['challenge_wrong', 'challenge_reused', 'challenge_too_fast', 'challenge_missing']));

    const logged = JSON.stringify(log.mock.calls);
    for (const secret of [EMAIL, MESSAGE, c.challengeToken, c.challengeToken.split('.')[0], payload.n, wrong]) {
      expect(logged).not.toContain(secret);
    }
  });
});
