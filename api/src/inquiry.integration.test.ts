// End to end through api/src/index.ts: real handlers and outreach store over faked tables.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createChallenge } from './lib/challenge.js';

type Row = Record<string, unknown> & { partitionKey: string; rowKey: string };
type Handler = (req: unknown, ctx: unknown) => Promise<{ status?: number; jsonBody?: unknown }>;

const tables = new Map<string, Map<string, Row>>();
const registered = new Map<string, Handler>();
let failingTable = '';
const batches: { table: string; size: number }[] = [];
const beginSend = vi.fn(() => Promise.resolve({}));
const ctx = { log: vi.fn() };

const rowsOf = (name: string): Row[] => [...(tables.get(name)?.values() ?? [])];
const unavailable = () => Object.assign(new Error('unavailable'), { statusCode: 503 });

function fakeTable(name: string) {
  const rows = tables.get(name) ?? new Map<string, Row>();
  tables.set(name, rows);
  const guard = () => (name === failingTable ? Promise.reject(unavailable()) : Promise.resolve());
  return {
    createTable: async () => {},
    getEntity(pk: string, rk: string) {
      const row = rows.get(`${pk}|${rk}`);
      return row ? Promise.resolve(row) : Promise.reject(Object.assign(new Error('nf'), { statusCode: 404 }));
    },
    createEntity(e: Row) {
      if (rows.has(`${e.partitionKey}|${e.rowKey}`)) return Promise.reject(Object.assign(new Error('conflict'), { statusCode: 409 }));
      rows.set(`${e.partitionKey}|${e.rowKey}`, e);
      return Promise.resolve();
    },
    async upsertEntity(e: Row) {
      await guard();
      rows.set(`${e.partitionKey}|${e.rowKey}`, e);
    },
    async submitTransaction(actions: [string, Row][]) {
      await guard(); // all or nothing: a failing table writes no row
      batches.push({ table: name, size: actions.length });
      for (const [, e] of actions) rows.set(`${e.partitionKey}|${e.rowKey}`, e);
    },
    deleteEntity(pk: string, rk: string) {
      rows.delete(`${pk}|${rk}`);
      return Promise.resolve();
    },
    // eslint-disable-next-line @typescript-eslint/require-await -- an async iterable with nothing to await
    async *listEntities(o?: { queryOptions?: { filter?: string } }) {
      const pk = /^PartitionKey eq '(.*)'$/.exec(o?.queryOptions?.filter ?? '')?.[1];
      for (const row of rows.values()) if (pk === undefined || row.partitionKey === pk) yield row;
    },
  };
}

vi.mock('@azure/functions', () => ({
  app: {
    http: (name: string, o: { handler: Handler }) => {
      registered.set(name, o.handler);
    },
  },
}));
vi.mock('@azure/data-tables', () => ({ TableClient: { fromConnectionString: (_cs: string, n: string) => fakeTable(n) } }));
vi.mock('@azure/communication-email', () => ({
  EmailClient: class {
    beginSend = beginSend;
  },
}));

const ENV = {
  ACS_CONNECTION_STRING: 'endpoint=https://acs.invalid/;accesskey=x',
  STORAGE_CONNECTION_STRING: 'UseDevelopmentStorage=true',
  MAIL_FROM: 'from@example.test',
  CONTACT_TO: 'inbox@example.test',
  IP_HASH_SALT: 'salt',
  CHALLENGE_SECRET: 'secret',
};

/** One valid contact POST with a fresh solved challenge (randomInt pinned: 1 plus 1). */
async function post(over: Record<string, string> = {}) {
  const { token } = createChallenge({ secret: ENV.CHALLENGE_SECRET, now: Date.now(), randomInt: (min) => min });
  vi.setSystemTime(Date.now() + 3001);
  const body = {
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    topic: 'copilot',
    message: 'Hello, I would like to talk.',
    challengeToken: token,
    challengeAnswer: '2',
    ...over,
  };
  return registered.get('contact')!(
    {
      method: 'POST',
      headers: new Headers({ 'content-type': 'application/json', accept: 'application/json' }),
      text: () => Promise.resolve(JSON.stringify(body)),
    },
    ctx,
  );
}

const OK = { status: 200, jsonBody: { ok: true } };

beforeEach(async () => {
  vi.resetModules();
  tables.clear();
  registered.clear();
  failingTable = '';
  batches.length = 0;
  beginSend.mockClear();
  ctx.log.mockClear();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-01-01T00:10:00Z'));
  for (const [k, v] of Object.entries(ENV)) vi.stubEnv(k, v);
  await import('./index.js');
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe('contact inquiry to outreach lead', () => {
  it('creates a lead with source "contact form" and its note', async () => {
    expect(await post()).toMatchObject(OK);
    const leads = rowsOf('outreachleads');
    expect(leads).toEqual([expect.objectContaining({ email: 'ada@example.com', source: 'contact form', status: 'new' })]);
    expect(rowsOf('outreachactivities')).toEqual([
      expect.objectContaining({
        partitionKey: leads[0]!.rowKey,
        kind: 'note',
        date: '2026-01-01',
        summary: 'Contact form (copilot): Hello, I would like to talk.',
      }),
    ]);
  });

  it('adds a second note and no second lead for the same email in another case', async () => {
    expect(await post()).toMatchObject(OK);
    expect(await post({ email: 'ADA@Example.COM', message: 'A second message, following up.' })).toMatchObject(OK);
    const leads = rowsOf('outreachleads');
    expect(leads).toHaveLength(1);
    const notes = rowsOf('outreachactivities');
    expect(notes.map((n) => n.partitionKey)).toEqual([leads[0]!.rowKey, leads[0]!.rowKey]);
    expect(notes.map((n) => n.summary)).toEqual([
      'Contact form (copilot): Hello, I would like to talk.',
      'Contact form (copilot): A second message, following up.',
    ]);
  });

  it('matches an existing lead whose stored email has mixed case', async () => {
    await fakeTable('outreachleads').upsertEntity({ partitionKey: 'lead', rowKey: 'seeded', email: 'Ada@Example.com' });
    expect(await post()).toMatchObject(OK);
    expect(rowsOf('outreachleads').map((l) => l.rowKey)).toEqual(['seeded']);
    expect(rowsOf('outreachactivities').map((n) => n.partitionKey)).toEqual(['seeded']);
  });

  it('records nothing for a privacy request', async () => {
    expect(await post({ topic: 'privacy' })).toMatchObject(OK);
    expect(beginSend).toHaveBeenCalledTimes(1); // the request was accepted and sent, not rejected early
    expect(rowsOf('outreachleads')).toEqual([]);
    expect(rowsOf('outreachactivities')).toEqual([]);
  });

  it('still returns the success body when the leads table fails', async () => {
    failingTable = 'outreachleads';
    expect(await post()).toEqual(expect.objectContaining(OK));
    expect(beginSend).toHaveBeenCalledTimes(1);
    expect(rowsOf('outreachleads')).toEqual([]);
    expect(rowsOf('outreachactivities')).toEqual([]);
    expect(ctx.log.mock.calls).toEqual([['inquiry failed: 503']]);
  });
});

describe('outreach import batch writes', () => {
  const admin = Buffer.from(JSON.stringify({ identityProvider: 'aad', userDetails: 'owner', userRoles: ['admin'] })).toString('base64');
  const importLeads = () =>
    registered.get('outreach-import')!(
      {
        method: 'POST',
        headers: new Headers({ 'content-type': 'application/json', 'x-ms-client-principal': admin }),
        text: () => Promise.resolve(JSON.stringify({ leads: [{ organization: 'Acme' }, { organization: 'Globex' }] })),
        params: {},
      },
      ctx,
    );

  it('writes all imported leads in one transaction', async () => {
    expect(await importLeads()).toMatchObject({ status: 200, jsonBody: { created: 2 } });
    expect(batches).toEqual([{ table: 'outreachleads', size: 2 }]);
    expect(rowsOf('outreachleads').map((l) => l.organization)).toEqual(['Acme', 'Globex']);
  });

  it('writes no lead and answers 500 when the transaction fails', async () => {
    failingTable = 'outreachleads';
    expect(await importLeads()).toMatchObject({ status: 500 });
    expect(rowsOf('outreachleads')).toEqual([]);
  });
});
