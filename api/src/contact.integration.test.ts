// Wiring test for api/src/index.ts: real handlers + mocked Azure SDKs.
import type { EmailMessage } from '@azure/communication-email';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Handler = (req: unknown, ctx: unknown) => Promise<{ status: number; headers?: Record<string, string>; jsonBody?: unknown }>;

const ENV = {
  ACS_CONNECTION_STRING: 'endpoint=https://acs.invalid/;accesskey=x',
  STORAGE_CONNECTION_STRING: 'UseDevelopmentStorage=true',
  MAIL_FROM: 'DoNotReply@example.test',
  CONTACT_TO: 'inbox@example.test',
  IP_HASH_SALT: 'salt',
  CHALLENGE_SECRET: 'integration-secret',
};

const base = { name: 'Ada Lovelace', email: 'Ada@Example.com', topic: 'copilot', message: 'Hello, I would like to talk.' };
let valid: typeof base & { challengeToken: string; challengeAnswer: string };

const getReq = () => ({ method: 'GET', headers: new Headers({ accept: 'application/json' }), text: () => Promise.resolve('') });
const solveQ = (q: string): string => {
  const m = /What is (\d+) (plus|minus) (\d+)\?/.exec(q);
  if (!m) throw new Error('question wording changed: update the pattern in solveQ');
  return String(m[2] === 'plus' ? Number(m[1]) + Number(m[3]) : Number(m[1]) - Number(m[3]));
};
/** Fetch a challenge through the real entry point, solve it, then wait out the time-trap. */
async function solvedChallenge(): Promise<{ challengeToken: string; challengeAnswer: string }> {
  const res = await challengeHandler(getReq(), { log });
  expect(res.status).toBe(200);
  const b = res.jsonBody as { question: string; token: string };
  vi.setSystemTime(Date.now() + 3000);
  return { challengeToken: b.token, challengeAnswer: solveQ(b.question) };
}

let sends: EmailMessage[];
let handler: Handler;
let challengeHandler: Handler;
let nonceRows: Set<string>;
let log: ReturnType<typeof vi.fn>;

async function load(): Promise<void> {
  vi.resetModules();
  sends = [];
  const rows = new Map<string, Record<string, unknown>>();
  nonceRows = new Set<string>();
  vi.doMock('@azure/functions', () => ({
    app: {
      http: (name: string, opts: { handler: Handler }) => {
        if (name === 'challenge') challengeHandler = opts.handler;
        else if (name === 'contact') handler = opts.handler;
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
    TableClient: {
      fromConnectionString: (_cs: string, table: string) =>
        table === 'challengenonces'
          ? {
              async createTable() {},
              createEntity(e: { rowKey: string }) {
                if (nonceRows.has(e.rowKey)) return Promise.reject(Object.assign(new Error('conflict'), { statusCode: 409 }));
                nonceRows.add(e.rowKey);
                return Promise.resolve();
              },
              deleteEntity(_pk: string, rk: string) {
                nonceRows.delete(rk);
                return Promise.resolve();
              },
              async *listEntities() {},
            }
          : {
              async createTable() {},
              getEntity(pk: string, rk: string) {
                const e = rows.get(`${pk}|${rk}`);
                if (!e) return Promise.reject(Object.assign(new Error('nf'), { statusCode: 404 }));
                return Promise.resolve(e);
              },
              upsertEntity(e: { partitionKey: string; rowKey: string }) {
                rows.set(`${e.partitionKey}|${e.rowKey}`, e);
                return Promise.resolve();
              },
              deleteEntity(pk: string, rk: string) {
                rows.delete(`${pk}|${rk}`);
                return Promise.resolve();
              },
              async *listEntities() {},
            },
    },
  }));
  await import('./index.js');
}

const request = (body: string, contentType: string, accept: string, ip = '203.0.113.7') => ({
  method: 'POST',
  headers: new Headers({ 'content-type': contentType, accept, 'x-azure-clientip': ip }),
  text: () => Promise.resolve(body),
});
const asJson = (b: unknown, ip?: string) => request(JSON.stringify(b), 'application/json', 'application/json', ip);
const call = (req: unknown) => handler(req, { log });

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-01-01T00:10:00Z'));
  Object.assign(process.env, ENV);
  log = vi.fn();
  await load();
  valid = { ...base, ...(await solvedChallenge()) };
});

afterEach(() => {
  vi.useRealTimers();
  vi.doUnmock('@azure/functions');
  vi.doUnmock('@azure/communication-email');
  vi.doUnmock('@azure/data-tables');
  for (const k of Object.keys(ENV)) delete process.env[k];
});

describe('contact function wiring', () => {
  it('registers the handler and sends one correctly addressed email for valid JSON', async () => {
    const res = await call(asJson(valid));
    expect(res.status).toBe(200);
    expect(res.jsonBody).toEqual({ ok: true });
    expect(sends).toHaveLength(1);
    expect(sends[0]?.senderAddress).toBe(ENV.MAIL_FROM);
    expect(sends[0]?.recipients.to?.[0]?.address).toBe(ENV.CONTACT_TO);
    expect(sends[0]?.replyTo?.[0]?.address).toBe('ada@example.com');
  });

  it('puts valid attribution in the notification email', async () => {
    const attribution = { source: 'nuget', medium: 'readme', campaign: 'cronscheduler.aspnetcore', landingPath: '/contact' };
    const res = await call(asJson({ ...valid, attribution }));
    expect(res.status).toBe(200);
    expect(sends).toHaveLength(1);
    const { plainText, html } = sends[0]?.content as { plainText: string; html: string };
    expect(plainText).toContain('Source: nuget / readme / cronscheduler.aspnetcore\n');
    expect(plainText).toContain('Landing page: /contact\n');
    expect(html).toContain('<strong>Source:</strong> nuget / readme / cronscheduler.aspnetcore');
  });

  it.each([
    ['a string', 'nuget'],
    ['bad fields', { source: '<script>', medium: 7, referrer: 'javascript:alert(1)', landingPath: 'contact', extra: 'x' }],
  ])('accepts garbage attribution (%s) and leaves it out of the email', async (_name, attribution) => {
    const res = await call(asJson({ ...valid, attribution }));
    expect(res.status).toBe(200);
    expect(sends).toHaveLength(1);
    const { plainText } = sends[0]?.content as { plainText: string };
    expect(plainText).not.toContain('Source:');
    expect(plainText).not.toContain('Referrer:');
    expect(plainText).not.toContain('Landing page:');
    expect(plainText).not.toContain('<script>');
    expect(plainText.toLowerCase()).not.toContain('<script');
  });

  it('serves a challenge, accepts its solution once, and rejects a replay as expired', async () => {
    const res = await challengeHandler(getReq(), { log });
    expect(res.headers).toMatchObject({ 'Cache-Control': 'no-store' });
    const c = await solvedChallenge();
    const first = await call(asJson({ ...base, ...c }));
    expect(first.status).toBe(200);
    expect(sends).toHaveLength(1);
    const replay = await call(asJson({ ...base, ...c }, '198.51.100.9'));
    expect(replay.status).toBe(400);
    expect(replay.jsonBody).toMatchObject({ ok: false, error: 'invalid', fields: { challenge: 'expired' } });
    expect(sends).toHaveLength(1);
  });

  it('rejects a wrong answer and a missing challenge without sending', async () => {
    const wrong = await call(asJson({ ...valid, challengeAnswer: '999' }));
    expect(wrong.jsonBody).toMatchObject({ fields: { challenge: 'invalid' } });
    const none = await call(asJson(base));
    expect(none.jsonBody).toMatchObject({ fields: { challenge: 'expired' } });
    expect(sends).toHaveLength(0);
  });

  it('returns 500 server from both endpoints when CHALLENGE_SECRET is missing', async () => {
    delete process.env.CHALLENGE_SECRET;
    const c = await challengeHandler(getReq(), { log });
    expect(c).toMatchObject({ status: 500, jsonBody: { ok: false, error: 'server' } });
    expect(log.mock.calls.some((x) => String(x[0]).includes('CHALLENGE_SECRET'))).toBe(true);
    const p = await call(asJson(valid));
    expect(p).toMatchObject({ status: 500, jsonBody: { ok: false, error: 'server' } });
    expect(sends).toHaveLength(0);
  });

  it('challenge endpoint answers 500 server when its handler throws', async () => {
    log.mockClear();
    const res = await challengeHandler({ ...getReq(), headers: null }, { log });
    expect(res).toMatchObject({ status: 500, jsonBody: { ok: false, error: 'server' } });
    // the error kind only: no message, stack or input
    expect(log.mock.calls).toEqual([['challenge failed', 'TypeError']]);
  });

  it('redirects a form-urlencoded submission to the thank-you page', async () => {
    const body = new URLSearchParams(valid).toString();
    const res = await call(request(body, 'application/x-www-form-urlencoded', 'text/html'));
    expect(res.status).toBe(303);
    expect(res.headers?.Location).toBe('/contact/thank-you');
    expect(sends).toHaveLength(1);
  });

  it('returns 400 with field errors for an invalid submission and sends nothing', async () => {
    const res = await call(asJson({ ...valid, email: 'nope' }));
    expect(res.status).toBe(400);
    expect(res.jsonBody).toMatchObject({ ok: false, error: 'invalid', fields: { email: 'invalid' } });
    expect(sends).toHaveLength(0);
  });

  it('rate limits the 6th request from the same IP within the window', async () => {
    for (let i = 0; i < 5; i++) expect((await call(asJson({ ...base, ...(await solvedChallenge()) }))).status).toBe(200);
    const res = await call(asJson(valid));
    expect(res.status).toBe(429);
    expect(res.jsonBody).toMatchObject({ ok: false, error: 'rate_limited' });
    expect(sends).toHaveLength(5);
    // a different IP is unaffected
    expect((await call(asJson({ ...base, ...(await solvedChallenge()) }, '198.51.100.9'))).status).toBe(200);
  });

  it('silently accepts a honeypot submission without sending', async () => {
    const res = await call(asJson({ ...valid, kdc_hp: 'bot' }));
    expect(res.status).toBe(200);
    expect(res.jsonBody).toEqual({ ok: true });
    expect(sends).toHaveLength(0);
  });

  it('returns 500 server and logs missing settings when configuration is absent', async () => {
    delete process.env.MAIL_FROM;
    const res = await call(asJson(valid));
    expect(res.status).toBe(500);
    expect(res.jsonBody).toMatchObject({ ok: false, error: 'server' });
    expect(log.mock.calls.some((c) => String(c[0]).includes('missing app setting(s)'))).toBe(true);
    expect(log.mock.calls.some((c) => String(c[0]).includes('MAIL_FROM'))).toBe(true);
    expect(sends).toHaveLength(0);
  });

  it('rejects an oversized body with 413', async () => {
    const res = await call(asJson({ ...valid, message: 'x'.repeat(40 * 1024) }));
    expect(res.status).toBe(413);
    expect(sends).toHaveLength(0);
  });

  it('rejects an oversized form post with a redirect to the error page', async () => {
    const res = await call(request(`message=${'x'.repeat(40 * 1024)}`, 'application/x-www-form-urlencoded', 'text/html'));
    expect(res.status).toBe(303);
    expect(res.headers?.Location).toBe('/contact/error');
    expect(sends).toHaveLength(0);
  });

  it('rejects an oversized body with 413 even when app settings are missing', async () => {
    delete process.env.MAIL_FROM;
    const res = await call(asJson({ ...valid, message: 'x'.repeat(40 * 1024) }));
    expect(res.status).toBe(413);
    expect(res.jsonBody).toMatchObject({ ok: false, error: 'invalid' });
  });

  it('stops reading a streamed oversized body and returns 413', async () => {
    let cancelled = false;
    const body = new ReadableStream<Uint8Array>(
      {
        pull(c) {
          c.enqueue(new Uint8Array(16 * 1024));
        },
        cancel() {
          cancelled = true;
        },
      },
      { highWaterMark: 0 },
    );
    const res = await call({ ...asJson(valid), body });
    expect(res.status).toBe(413);
    expect(cancelled).toBe(true);
    expect(sends).toHaveLength(0);
  });
});
