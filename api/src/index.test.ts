// Entry-point wiring tests: the Azure SDKs are mocked, so no client is built for real and nothing hits the network.
import type { EmailMessage } from '@azure/communication-email';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createChallenge } from './lib/challenge.js';

type Handler = (req: unknown, ctx: unknown) => Promise<{ status?: number; jsonBody?: unknown; headers?: unknown; body?: unknown }>;
const registered = new Map<string, { handler: Handler; methods: string[]; route: string }>();
const createTable = vi.fn().mockResolvedValue({});
const notFound = () => Promise.reject(Object.assign(new Error('nf'), { statusCode: 404 }));
const fromConnectionString = vi.fn((_cs: string, _name: string) => ({
  createTable,
  getEntity: notFound,
  createEntity: async () => {},
  upsertEntity: (e: Record<string, unknown>) => upsertEntity(_name, e),
  deleteEntity: notFound,
  async *listEntities() {},
}));
const upsertEntity = vi.fn(async (_table: string, _e: Record<string, unknown>) => {});
const beginSend = vi.fn((_m: EmailMessage) => Promise.resolve({}));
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
    beginSend = beginSend;
  },
}));

const ENV_KEYS = ['ACS_CONNECTION_STRING', 'STORAGE_CONNECTION_STRING', 'MAIL_FROM', 'CONTACT_TO', 'IP_HASH_SALT', 'CHALLENGE_SECRET'];
const OPTIONAL_KEYS = ['OUTREACH_MAIL_FROM', 'OUTREACH_REPLY_TO', 'OUTREACH_POSTAL_ADDRESS', 'SITE_ORIGIN'];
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
  beginSend.mockClear();
  upsertEntity.mockClear();
  for (const k of [...ENV_KEYS, ...OPTIONAL_KEYS]) delete process.env[k];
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

describe('waitlist sender settings', () => {
  const REQUIRED_ENV = {
    ACS_CONNECTION_STRING: 'x',
    STORAGE_CONNECTION_STRING: 'x',
    IP_HASH_SALT: 'salt',
    CHALLENGE_SECRET: 'secret',
    MAIL_FROM: 'from@example.test',
    CONTACT_TO: 'inbox@example.test',
  };
  afterEach(() => {
    vi.useRealTimers();
  });

  /** Signs up once with a solved challenge and returns the confirmation message. */
  async function confirmation(env: Record<string, string>): Promise<EmailMessage> {
    Object.assign(process.env, REQUIRED_ENV, env);
    await load();
    vi.useFakeTimers({ toFake: ['Date'] });
    const { token } = createChallenge({ secret: 'secret', now: Date.now(), randomInt: (min) => min }); // 1 plus 1
    vi.setSystemTime(Date.now() + 3001);
    const body = {
      name: 'Ada',
      email: 'ada@example.com',
      orgType: 'biz_51_500',
      agentStage: 'team_no_rules',
      tools: ['cursor'],
      help: 'adoption_sprint',
      goal: 'Ship',
      consent: true,
      challengeToken: token,
      challengeAnswer: '2',
    };
    const res = await registered.get('waitlist')!.handler(request('POST', JSON.stringify(body)), ctx);
    expect(res.status).toBe(200);
    const message = beginSend.mock.calls[0]![0];
    expect(message.recipients.to?.[0]?.address).toBe('ada@example.com');
    return message;
  }

  it('sends the confirmation from OUTREACH_MAIL_FROM with OUTREACH_REPLY_TO when set', async () => {
    const m = await confirmation({ OUTREACH_MAIL_FROM: 'hello@example.test', OUTREACH_REPLY_TO: 'reply@example.test' });
    expect(m.senderAddress).toBe('hello@example.test');
    expect(m.replyTo?.[0]?.address).toBe('reply@example.test');
  });

  it('falls back to MAIL_FROM and CONTACT_TO', async () => {
    const m = await confirmation({});
    expect(m.senderAddress).toBe('from@example.test');
    expect(m.replyTo?.[0]?.address).toBe('inbox@example.test');
  });

  it('answers 413 to an oversized body without building a client', async () => {
    Object.assign(process.env, REQUIRED_ENV);
    await load();
    const res = await registered.get('waitlist')!.handler(request('POST', 'x'.repeat(33 * 1024)), ctx);
    expect(res).toMatchObject({ status: 413, jsonBody: { ok: false, error: 'invalid' } });
    expect(fromConnectionString).not.toHaveBeenCalled();
  });
});

describe('waitlist admin setup', () => {
  const admin = (method: string) => {
    const req = request(method, '{"status":"closed"}');
    req.headers.set('x-ms-client-principal', Buffer.from(JSON.stringify({ userRoles: ['admin'] })).toString('base64'));
    return { ...req, params: { id: 'a'.repeat(64) } };
  };

  it('works with only STORAGE_CONNECTION_STRING set', async () => {
    process.env.STORAGE_CONNECTION_STRING = 'x';
    await load();
    const list = await registered.get('outreach-waitlist-list')!.handler(admin('GET'), ctx);
    expect(list).toMatchObject({ status: 200, jsonBody: { entries: [] } });
    // The fake table is empty, so 404 shows each handler reached the store.
    for (const [name, method] of [
      ['outreach-waitlist-entry', 'PATCH'],
      ['outreach-waitlist-entry', 'DELETE'],
      ['outreach-waitlist-promote', 'POST'],
    ] as const) {
      expect((await registered.get(name)!.handler(admin(method), ctx)).status, `${method} ${name}`).toBe(404);
    }
    expect(ctx.log).not.toHaveBeenCalledWith(expect.stringContaining('missing app setting'));
  });

  it('answers 503 without STORAGE_CONNECTION_STRING', async () => {
    await load();
    const res = await registered.get('outreach-waitlist-list')!.handler(admin('GET'), ctx);
    expect(res.status).toBe(503);
    expect(fromConnectionString).not.toHaveBeenCalled();
  });
});

describe('contact inquiry recording', () => {
  const LEAD_TABLES = ['outreachleads', 'outreachactivities'];
  const OK = { status: 200, jsonBody: { ok: true } };
  afterEach(() => {
    vi.useRealTimers();
  });

  /** Sends one valid contact message with a solved challenge. */
  async function submit() {
    for (const k of ENV_KEYS) process.env[k] = k === 'MAIL_FROM' || k === 'CONTACT_TO' ? 'a@example.test' : 'x';
    await load();
    vi.useFakeTimers({ toFake: ['Date'] });
    const { token } = createChallenge({ secret: 'x', now: Date.now(), randomInt: (min) => min }); // 1 plus 1
    vi.setSystemTime(Date.now() + 3001);
    const body = {
      name: 'Ada',
      email: 'ada@example.com',
      topic: 'copilot',
      message: 'Hello, I would like to talk.',
      challengeToken: token,
      challengeAnswer: '2',
    };
    return registered.get('contact')!.handler(request('POST', JSON.stringify(body)), ctx);
  }

  it('saves a lead and its note through the outreach store', async () => {
    expect(await submit()).toMatchObject(OK);
    expect(upsertEntity.mock.calls.filter((c) => LEAD_TABLES.includes(c[0]))).toEqual([
      ['outreachleads', expect.objectContaining({ email: 'ada@example.com', organization: 'example.com', source: 'contact form' })],
      ['outreachactivities', expect.objectContaining({ kind: 'note', summary: 'Contact form (copilot): Hello, I would like to talk.' })],
    ]);
  });

  it('skips recording with one log line when the store is unavailable', async () => {
    beginSend.mockImplementationOnce(() => {
      delete process.env.STORAGE_CONNECTION_STRING; // gone only after the request's own setup
      return Promise.resolve({});
    });
    expect(await submit()).toMatchObject(OK);
    expect(ctx.log.mock.calls).toEqual([['missing app setting(s): STORAGE_CONNECTION_STRING']]);
    expect(fromConnectionString.mock.calls.map((c) => c[1])).not.toContain('outreachleads');
  });

  it('still answers success when the store rejects the write', async () => {
    upsertEntity.mockImplementation((table) => {
      if (LEAD_TABLES.includes(table)) return Promise.reject(Object.assign(new Error('ada@example.com'), { statusCode: 500 }));
      return Promise.resolve();
    });
    expect(await submit()).toMatchObject(OK);
    expect(ctx.log.mock.calls).toEqual([['inquiry failed: 500']]);
    upsertEntity.mockImplementation(async () => {});
  });
});

describe('waitlist store cache', () => {
  const list = () => {
    const req = request('GET');
    req.headers.set('x-ms-client-principal', Buffer.from(JSON.stringify({ userRoles: ['admin'] })).toString('base64'));
    return registered.get('outreach-waitlist-list')!.handler(req, ctx);
  };

  it('builds one TableClient for two concurrent cold calls', async () => {
    process.env.STORAGE_CONNECTION_STRING = 'x';
    await load();
    const results = await Promise.all([list(), list()]);
    expect(results.map((r) => r.status)).toEqual([200, 200]);
    expect(fromConnectionString).toHaveBeenCalledTimes(1);
    expect(createTable).toHaveBeenCalledTimes(1);
  });

  it('forgets a rejected attempt so the next call retries', async () => {
    process.env.STORAGE_CONNECTION_STRING = 'x';
    await load();
    fromConnectionString.mockImplementationOnce(() => {
      throw new Error('bad connection string');
    });
    expect((await list()).status).toBe(500);
    expect((await list()).status).toBe(200);
    expect(fromConnectionString).toHaveBeenCalledTimes(2);
  });
});

describe('outreach store cache', () => {
  const list = () => {
    const req = request('GET');
    req.headers.set('x-ms-client-principal', Buffer.from(JSON.stringify({ userRoles: ['admin'] })).toString('base64'));
    return registered.get('outreach-leads')!.handler(req, ctx);
  };

  it('builds the store once for two concurrent cold calls and reuses it', async () => {
    process.env.STORAGE_CONNECTION_STRING = 'x';
    await load();
    const results = await Promise.all([list(), list()]);
    expect(results.map((r) => r.status)).toEqual([200, 200]);
    expect((await list()).status).toBe(200);
    expect(fromConnectionString.mock.calls.map((c) => c[1])).toEqual(['outreachleads', 'outreachactivities']);
    expect(createTable).toHaveBeenCalledTimes(2);
  });

  it('forgets a rejected attempt so the next call retries', async () => {
    process.env.STORAGE_CONNECTION_STRING = 'x';
    await load();
    fromConnectionString.mockImplementationOnce(() => {
      throw new Error('bad connection string');
    });
    expect((await list()).status).not.toBe(200);
    expect((await list()).status).toBe(200);
  });
});

describe('auth store cache', () => {
  const token = () => {
    const req = request('POST', 'grant_type=refresh_token&refresh_token=nope&client_id=kdc-' + 'a'.repeat(32));
    req.headers.set('content-type', 'application/x-www-form-urlencoded');
    return registered.get('oauth-token')!.handler(req, ctx);
  };

  it('builds one TableClient for two concurrent cold calls', async () => {
    process.env.STORAGE_CONNECTION_STRING = 'x';
    await load();
    const results = await Promise.all([token(), token()]);
    expect(results.map((r) => r.status)).toEqual([400, 400]);
    expect(fromConnectionString).toHaveBeenCalledTimes(1);
    expect(createTable).toHaveBeenCalledTimes(1);
  });

  it('forgets a rejected attempt so the next call retries', async () => {
    process.env.STORAGE_CONNECTION_STRING = 'x';
    await load();
    fromConnectionString.mockImplementationOnce(() => {
      throw new Error('bad connection string');
    });
    expect((await token()).status).toBe(500);
    expect((await token()).status).toBe(400);
    expect(fromConnectionString).toHaveBeenCalledTimes(2);
  });

  it('builds the store once across two calls', async () => {
    process.env.STORAGE_CONNECTION_STRING = 'x';
    await load();
    expect((await token()).status).toBe(400);
    expect((await token()).status).toBe(400);
    expect(fromConnectionString.mock.calls.map((c) => c[1])).toEqual(['mcpauth']);
    expect(createTable).toHaveBeenCalledTimes(1);
  });
});

describe('outreach email sender', () => {
  afterEach(() => {
    vi.doUnmock('./lib/outreach/email.js');
    vi.doUnmock('./lib/outreach/handlers.js');
  });

  it('turns a throwing sender setup into a rejected promise', async () => {
    vi.doMock('./lib/outreach/email.js', async (importActual) => ({
      ...(await importActual<typeof import('./lib/outreach/email.js')>()),
      readEmailConfig: () => {
        throw new Error('boom');
      },
    }));
    vi.doMock('./lib/outreach/handlers.js', async (importActual) => {
      const actual = await importActual<typeof import('./lib/outreach/handlers.js')>();
      const probe: typeof actual.OUTREACH_HANDLERS.email.handler = (_req, _params, deps) =>
        deps.getEmail!().then(
          () => ({ status: 200 }),
          () => ({ status: 418 }),
        );
      return { ...actual, OUTREACH_HANDLERS: { ...actual.OUTREACH_HANDLERS, email: { methods: ['POST'], handler: probe } } };
    });
    await load();
    expect((await call('outreach-email')).status).toBe(418);
  });
});

describe('analytics wiring', () => {
  const beacon = () => {
    const req = request('POST', '{"p":"/"}');
    req.headers.set('origin', 'https://kingdavidconsulting.com');
    req.headers.set('user-agent', 'Mozilla/5.0 (X11; Linux x86_64) Firefox/130.0');
    return registered.get('hit')!.handler(req, ctx);
  };
  const report = () => {
    const req = request('GET');
    req.headers.set('x-ms-client-principal', Buffer.from(JSON.stringify({ userRoles: ['admin'] })).toString('base64'));
    return registered.get('analytics-report')!.handler(req, ctx);
  };
  const NO_CONTENT = { status: 204, headers: { 'Cache-Control': 'no-store' } };

  it('registers the hit and report routes', async () => {
    await load();
    expect(registered.get('hit')).toMatchObject({ methods: ['POST'], authLevel: 'anonymous', route: 'hit' });
    expect(registered.get('analytics-report')).toMatchObject({
      methods: ['GET'],
      authLevel: 'anonymous',
      route: 'outreach/analytics/report',
    });
  });

  it('answers 204 and logs once when STORAGE_CONNECTION_STRING is missing', async () => {
    await load();
    expect(await beacon()).toEqual(NO_CONTENT);
    expect(await beacon()).toEqual(NO_CONTENT);
    expect(ctx.log.mock.calls).toEqual([['missing app setting(s): STORAGE_CONNECTION_STRING']]);
    expect(fromConnectionString).not.toHaveBeenCalled();
    expect((await report()).status).toBe(500);
  });

  it('answers 204 when a table cannot be opened, then retries', async () => {
    process.env.STORAGE_CONNECTION_STRING = 'x';
    await load();
    fromConnectionString.mockImplementationOnce(() => {
      throw new Error('bad connection string');
    });
    expect(await beacon()).toEqual(NO_CONTENT);
    expect(ctx.log).toHaveBeenCalledWith('hit failed', 'Error');
    expect(await beacon()).toEqual(NO_CONTENT);
    expect(fromConnectionString.mock.calls.map((c) => c[1])).toEqual(['Hits', 'Hits', 'HitsDaily', 'HitSalts', 'ratelimits']);
  });
});
