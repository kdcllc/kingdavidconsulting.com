// Wiring test for the waitlist registrations in api/src/index.ts: real handlers + mocked Azure SDKs.
import type { EmailMessage } from '@azure/communication-email';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createChallenge } from './lib/challenge.js';

type Handler = (req: unknown, ctx: unknown) => Promise<{ status: number; jsonBody?: unknown }>;
type Entity = Record<string, unknown>;

const ENV = {
  ACS_CONNECTION_STRING: 'endpoint=https://acs.invalid/;accesskey=x',
  STORAGE_CONNECTION_STRING: 'UseDevelopmentStorage=true',
  MAIL_FROM: 'DoNotReply@example.test',
  CONTACT_TO: 'inbox@example.test',
  IP_HASH_SALT: 'salt',
  CHALLENGE_SECRET: 'integration-secret',
};
/** Optional settings that would change the addresses asserted below. */
const OPTIONAL = ['OUTREACH_MAIL_FROM', 'OUTREACH_REPLY_TO', 'OUTREACH_POSTAL_ADDRESS', 'SITE_ORIGIN'];

const signup = {
  name: 'Ada Lovelace',
  email: 'Ada@Example.com',
  orgType: 'biz_51_500',
  agentStage: 'team_no_rules',
  tools: ['claude_code', 'cursor'],
  help: 'adoption_sprint',
  goal: 'Ship reviewed features every week.',
  start: 'this_quarter',
  budget: '',
  consent: true,
};

let handlers: Map<string, Handler>;
let sends: EmailMessage[];
let upserts: { table: string; entity: Entity }[]; // every row write (create or upsert)
let tableCalls: number;
let mailClients: number;
let mailFails: boolean;
let sendAttempts: number;

async function load(): Promise<void> {
  vi.resetModules();
  handlers = new Map();
  sends = [];
  upserts = [];
  tableCalls = 0;
  mailClients = 0;
  mailFails = false;
  sendAttempts = 0;
  const rows = new Map<string, Entity>();
  vi.doMock('@azure/functions', () => ({
    app: { http: (name: string, opts: { handler: Handler }) => handlers.set(name, opts.handler) },
  }));
  vi.doMock('@azure/communication-email', () => ({
    EmailClient: class {
      constructor() {
        mailClients += 1;
      }
      beginSend(message: EmailMessage) {
        sendAttempts += 1;
        if (mailFails) return Promise.reject(new Error('mail down'));
        sends.push(message);
        return Promise.resolve({});
      }
    },
  }));
  vi.doMock('@azure/data-tables', () => ({
    TableClient: {
      fromConnectionString: (_cs: string, table: string) => ({
        async createTable() {},
        getEntity(pk: string, rk: string) {
          tableCalls += 1;
          const e = rows.get(`${table}|${pk}|${rk}`);
          if (!e) return Promise.reject(Object.assign(new Error('not found'), { statusCode: 404 }));
          return Promise.resolve(e);
        },
        upsertEntity(entity: Entity) {
          tableCalls += 1;
          upserts.push({ table, entity });
          rows.set(`${table}|${String(entity.partitionKey)}|${String(entity.rowKey)}`, entity);
          return Promise.resolve();
        },
        createEntity(entity: Entity) {
          tableCalls += 1;
          const key = `${table}|${String(entity.partitionKey)}|${String(entity.rowKey)}`;
          if (rows.has(key)) return Promise.reject(Object.assign(new Error('conflict'), { statusCode: 409 }));
          upserts.push({ table, entity });
          rows.set(key, entity);
          return Promise.resolve();
        },
        deleteEntity(pk: string, rk: string) {
          tableCalls += 1;
          if (!rows.delete(`${table}|${pk}|${rk}`)) return Promise.reject(Object.assign(new Error('not found'), { statusCode: 404 }));
          return Promise.resolve();
        },
        async *listEntities() {
          await Promise.resolve();
          for (const [k, e] of rows) if (k.startsWith(`${table}|`)) yield e;
        },
      }),
    },
  }));
  await import('./index.js');
}

const post = (body: unknown) => ({
  method: 'POST',
  headers: new Headers({ 'content-type': 'application/json', accept: 'application/json', 'x-azure-clientip': '203.0.113.7' }),
  text: () => Promise.resolve(JSON.stringify(body)),
});

/** A real token made with the test secret, then the clock moved past the 3 s time-trap. */
function solved(): { challengeToken: string; challengeAnswer: string } {
  const { token } = createChallenge({ secret: ENV.CHALLENGE_SECRET, now: Date.now(), randomInt: (min) => min }); // 1 plus 1
  vi.setSystemTime(Date.now() + 3001);
  return { challengeToken: token, challengeAnswer: '2' };
}

const submit = (extra: Entity = {}) => handlers.get('waitlist')!(post({ ...signup, ...solved(), ...extra }), { log: vi.fn() });
const stored = () => upserts.filter((u) => u.table === 'waitlist').map((u) => u.entity);
const to = (m: EmailMessage | undefined) => m?.recipients.to?.[0]?.address;

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-01-01T00:10:00Z'));
  Object.assign(process.env, ENV);
  for (const k of OPTIONAL) delete process.env[k];
  await load();
});

afterEach(() => {
  vi.useRealTimers();
  vi.doUnmock('@azure/functions');
  vi.doUnmock('@azure/communication-email');
  vi.doUnmock('@azure/data-tables');
  for (const k of Object.keys(ENV)) delete process.env[k];
});

describe('waitlist function wiring', () => {
  it('returns 500 server and stores nothing when a required setting is missing', async () => {
    delete process.env.CHALLENGE_SECRET;
    const res = await submit();
    expect(res).toMatchObject({ status: 500, jsonBody: { ok: false, error: 'server' } });
    expect(stored()).toHaveLength(0);
    expect(sends).toHaveLength(0);
  });

  it('stores one entry and emails the sign-up and the owner', async () => {
    const res = await submit();
    expect(res).toMatchObject({ status: 200, jsonBody: { ok: true } });
    expect(stored()).toHaveLength(1);
    expect(stored()[0]).toMatchObject({ partitionKey: 'entry', email: 'ada@example.com', submissions: 1 });
    expect(sends.map(to)).toEqual(['ada@example.com', ENV.CONTACT_TO]);
    expect(sends[1]?.content.subject).toContain('[waitlist]');
    expect(sends[1]?.content.subject).not.toContain('Updated: ');
  });

  it('updates the same row on a repeat sign-up and sends no second confirmation', async () => {
    expect((await submit()).status).toBe(200);
    sends.length = 0;
    expect((await submit({ email: 'ada@example.com' })).status).toBe(200);
    const [first, second] = stored();
    expect(stored()).toHaveLength(2);
    expect(second?.rowKey).toBe(first?.rowKey);
    expect(second?.submissions).toBe(2);
    expect(sends.map(to)).toEqual([ENV.CONTACT_TO]);
    expect(sends[0]?.content.subject.startsWith('Updated: ')).toBe(true);
  });

  it('answers 200 to a honeypot submission without storing or sending', async () => {
    const res = await submit({ kdc_hp: 'bot' });
    expect(res).toMatchObject({ status: 200, jsonBody: { ok: true } });
    expect(stored()).toHaveLength(0);
    expect(sends).toHaveLength(0);
  });

  it('still answers 200 with the entry stored when the mail client throws', async () => {
    mailFails = true;
    const res = await submit();
    expect(res).toMatchObject({ status: 200, jsonBody: { ok: true } });
    expect(sendAttempts).toBe(2);
    expect(stored()).toHaveLength(1);
  });

  it('stores the entry without constructing a mail client when ACS settings are missing', async () => {
    delete process.env.ACS_CONNECTION_STRING;
    const res = await submit();
    expect(res).toMatchObject({ status: 200, jsonBody: { ok: true } });
    expect(stored()).toHaveLength(1);
    expect(mailClients).toBe(0);
  });

  it('deletes an entry for an admin only; an unknown id is 404', async () => {
    expect((await submit()).status).toBe(200);
    const id = String(stored()[0]?.rowKey);
    const remove = (roles: string[], entryId = id) => {
      const principal = Buffer.from(JSON.stringify({ identityProvider: 'aad', userDetails: 'o', userRoles: roles })).toString('base64');
      const headers = new Headers({ 'x-ms-client-principal': principal });
      return handlers.get('outreach-waitlist-entry')!(
        { method: 'DELETE', headers, params: { id: entryId }, text: () => Promise.resolve('') },
        { log: vi.fn() },
      );
    };
    const list = async () => {
      const principal = Buffer.from(JSON.stringify({ userRoles: ['admin'] })).toString('base64');
      const headers = new Headers({ 'x-ms-client-principal': principal });
      const res = await handlers.get('outreach-waitlist-list')!(
        { method: 'GET', headers, text: () => Promise.resolve('') },
        { log: vi.fn() },
      );
      return (res.jsonBody as { entries: { id: string }[] }).entries.map((e) => e.id);
    };

    expect((await remove(['authenticated'])).status).toBe(403);
    expect(await list()).toEqual([id]);
    expect(await remove(['admin'])).toMatchObject({ status: 200, jsonBody: { ok: true } });
    expect(await list()).toEqual([]);
    expect((await remove(['admin'])).status).toBe(404);
    expect((await remove(['admin'], 'f'.repeat(64))).status).toBe(404);
  });

  it.each([
    ['outreach-waitlist-list', 'GET'],
    ['outreach-waitlist-entry', 'PATCH'],
    ['outreach-waitlist-entry', 'DELETE'],
    ['outreach-waitlist-promote', 'POST'],
  ])('registers %s and answers 401 without a principal', async (name, method) => {
    const handler = handlers.get(name);
    expect(handler).toBeDefined();
    const req = {
      method,
      headers: new Headers({ accept: 'application/json' }),
      params: { id: 'a'.repeat(64) },
      text: () => Promise.resolve('{}'),
    };
    const res = await handler!(req, { log: vi.fn() });
    expect(res.status).toBe(401);
    expect(tableCalls).toBe(0);
  });
});
