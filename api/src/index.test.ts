// Entry-point wiring tests: the Azure SDKs are mocked, so no client is built for real and nothing hits the network.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Handler = (req: unknown, ctx: unknown) => Promise<{ status?: number; jsonBody?: unknown; headers?: unknown; body?: unknown }>;
const registered = new Map<string, { handler: Handler; methods: string[]; route: string }>();
const createTable = vi.fn().mockResolvedValue({});
const fromConnectionString = vi.fn((_cs: string, _name: string) => ({ createTable }));
const emailCtor = vi.fn();

vi.mock('@azure/functions', () => ({
  app: {
    http: (name: string, o: { handler: Handler; methods: string[]; route: string }) => {
      registered.set(name, o);
    },
  },
}));
vi.mock('@azure/data-tables', () => ({ TableClient: { fromConnectionString: (cs: string, n: string) => fromConnectionString(cs, n) } }));
vi.mock('@azure/communication-email', () => ({
  EmailClient: class {
    constructor(...a: unknown[]) {
      emailCtor(...a);
    }
  },
}));

const ENV_KEYS = ['ACS_CONNECTION_STRING', 'STORAGE_CONNECTION_STRING', 'MAIL_FROM', 'CONTACT_TO', 'IP_HASH_SALT', 'CHALLENGE_SECRET'];
const savedEnv = { ...process.env };
const ctx = { log: vi.fn() };
const request = (method: string, text = '{}') => ({
  method,
  headers: new Map([
    ['content-type', 'application/json'],
    ['accept', 'application/json'],
  ]),
  text: () => Promise.resolve(text),
  query: new URLSearchParams(),
  params: {},
  url: 'https://example.test/api/x',
});

async function load() {
  vi.resetModules();
  registered.clear();
  await import('./index.js');
}
const call = (name: string, method = 'POST') => registered.get(name)!.handler(request(method), ctx);

beforeEach(() => {
  createTable.mockClear();
  fromConnectionString.mockClear();
  emailCtor.mockClear();
  ctx.log.mockClear();
  for (const k of ENV_KEYS) delete process.env[k];
});
afterEach(() => {
  process.env = { ...savedEnv };
});

describe('function registration', () => {
  it('registers contact, challenge, unsubscribe, oauth and outreach routes', async () => {
    await load();
    expect(registered.get('contact')).toMatchObject({ methods: ['POST'], route: 'contact' });
    expect(registered.get('challenge')).toMatchObject({ methods: ['GET'], route: 'challenge' });
    expect(registered.get('unsubscribe')).toMatchObject({ methods: ['GET', 'POST'], route: 'unsubscribe' });
    for (const n of ['oauth-register', 'oauth-authorize', 'oauth-token', 'outreach-leads', 'outreach-email']) {
      expect(registered.has(n)).toBe(true);
    }
  });
});

describe('contact handler setup', () => {
  it('answers 500 server and builds no SDK client when a setting is missing', async () => {
    await load();
    const res = await call('contact');
    expect(res.status).toBe(500);
    expect(res.jsonBody).toEqual({ ok: false, error: 'server' });
    expect(ctx.log).toHaveBeenCalledWith(expect.stringContaining('missing app setting(s): ACS_CONNECTION_STRING'));
    expect(fromConnectionString).not.toHaveBeenCalled();
    expect(createTable).not.toHaveBeenCalled();
    expect(emailCtor).not.toHaveBeenCalled();
  });

  it('creates each table once on the first request and reuses the cache on the second', async () => {
    for (const k of ENV_KEYS) process.env[k] = k === 'MAIL_FROM' || k === 'CONTACT_TO' ? 'a@example.test' : 'x';
    await load();
    await call('contact');
    expect(fromConnectionString.mock.calls.map((c) => c[1])).toEqual(['ratelimits', 'challengenonces']);
    expect(createTable).toHaveBeenCalledTimes(2);
    expect(emailCtor).toHaveBeenCalledTimes(1);
    await call('contact');
    expect(fromConnectionString).toHaveBeenCalledTimes(2);
    expect(createTable).toHaveBeenCalledTimes(2);
    expect(emailCtor).toHaveBeenCalledTimes(1);
  });
});

describe('challenge handler', () => {
  it('answers 500 server when CHALLENGE_SECRET is missing', async () => {
    await load();
    const res = await call('challenge', 'GET');
    expect(res.status).toBe(500);
    expect(res.jsonBody).toEqual({ ok: false, error: 'server' });
    expect(fromConnectionString).not.toHaveBeenCalled();
  });

  it('answers 200 with a token when the secret is set', async () => {
    process.env.CHALLENGE_SECRET = 'secret';
    await load();
    const res = await call('challenge', 'GET');
    expect(res.status).toBe(200);
  });
});

describe('waitlist handler setup', () => {
  it('registers POST waitlist', async () => {
    await load();
    expect(registered.get('waitlist')).toMatchObject({ methods: ['POST'], route: 'waitlist' });
  });

  it('answers 500 server, logs the missing names and builds no client', async () => {
    await load();
    const res = await call('waitlist');
    expect(res.status).toBe(500);
    expect(res.jsonBody).toEqual({ ok: false, error: 'server' });
    expect(ctx.log).toHaveBeenCalledWith('missing app setting(s): STORAGE_CONNECTION_STRING, IP_HASH_SALT, CHALLENGE_SECRET');
    expect(fromConnectionString).not.toHaveBeenCalled();
    expect(emailCtor).not.toHaveBeenCalled();
  });
});
