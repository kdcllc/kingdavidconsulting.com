// Task 02 gap: attribution from a POST through api/src/index.ts reaches the stored lead, note and email.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createChallenge } from './lib/challenge.js';

type Row = Record<string, unknown> & { partitionKey: string; rowKey: string };
type Handler = (req: unknown, ctx: unknown) => Promise<{ status?: number; jsonBody?: unknown }>;

const tables = new Map<string, Map<string, Row>>();
const registered = new Map<string, Handler>();
const beginSend = vi.fn<(message: { content: { plainText: string } }) => Promise<unknown>>(() => Promise.resolve({}));

const rowsOf = (name: string): Row[] => [...(tables.get(name)?.values() ?? [])];
const keyOf = (e: Row) => `${e.partitionKey}|${e.rowKey}`;

function fakeTable(name: string) {
  const rows = tables.get(name) ?? new Map<string, Row>();
  tables.set(name, rows);
  const put = (e: Row) => {
    rows.set(keyOf(e), e);
    return Promise.resolve();
  };
  return {
    createTable: () => Promise.resolve(),
    getEntity(pk: string, rk: string) {
      const row = rows.get(`${pk}|${rk}`);
      return row ? Promise.resolve(row) : Promise.reject(Object.assign(new Error('nf'), { statusCode: 404 }));
    },
    createEntity: (e: Row) => (rows.has(keyOf(e)) ? Promise.reject(Object.assign(new Error('conflict'), { statusCode: 409 })) : put(e)),
    upsertEntity: put,
    async submitTransaction(actions: [string, Row][]) {
      for (const [, e] of actions) await put(e);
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
vi.mock('@azure/data-tables', () => ({ TableClient: { fromConnectionString: (_c: string, name: string) => fakeTable(name) } }));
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

beforeEach(async () => {
  vi.resetModules();
  tables.clear();
  registered.clear();
  beginSend.mockClear();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-01-01T00:10:00Z'));
  for (const [k, v] of Object.entries(ENV)) vi.stubEnv(k, v);
  await import('./index.js');
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe('contact attribution end to end', () => {
  it('records sanitized attribution on the lead source, the note and the email', async () => {
    const { token } = createChallenge({ secret: ENV.CHALLENGE_SECRET, now: Date.now(), randomInt: (min) => min });
    vi.setSystemTime(Date.now() + 3001);
    const body = {
      name: 'Test Sender',
      email: 'sender@example.com',
      topic: 'copilot',
      message: 'Hello, I would like to talk.',
      challengeToken: token,
      challengeAnswer: '2',
      attribution: { source: 'nuget', medium: 'readme', campaign: 'cronscheduler.aspnetcore', landingPath: '/', junk: 'x' },
    };
    const res = await registered.get('contact')!(
      {
        method: 'POST',
        headers: new Headers({ 'content-type': 'application/json', accept: 'application/json' }),
        text: () => Promise.resolve(JSON.stringify(body)),
      },
      { log: vi.fn() },
    );

    expect(res).toMatchObject({ status: 200, jsonBody: { ok: true } });
    const from = 'nuget / readme / cronscheduler.aspnetcore';
    expect(rowsOf('outreachleads')).toEqual([expect.objectContaining({ source: `contact form \u00b7 ${from}` })]);
    expect(rowsOf('outreachactivities')).toEqual([
      expect.objectContaining({ summary: `Contact form (copilot): Hello, I would like to talk. [via ${from}]` }),
    ]);
    const { plainText } = beginSend.mock.calls[0]![0].content;
    expect(plainText).toContain(`Source: ${from}\n`);
    expect(plainText).toContain('Landing page: /\n');
    expect(plainText).not.toContain('junk');
  });
});
