// Connector entry tests: Azure SDKs mocked, no network, env restored after each test.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_TABLE } from '../lib/oauth/store.js';

type Res = { status?: number; jsonBody?: Record<string, unknown>; headers?: Record<string, string> };
type Handler = (req: unknown, ctx: unknown) => Promise<Res>;
const registered = new Map<string, { handler: Handler; methods: string[]; route: string }>();
const createTable = vi.fn().mockResolvedValue({});
const getEntity = vi.fn().mockRejectedValue({ statusCode: 404 });
const fromConnectionString = vi.fn((_cs: string, _name: string) => ({
  createTable,
  getEntity,
  async *listEntities() {
    yield* await Promise.resolve([]);
  },
}));

vi.mock('@azure/functions', () => ({
  app: {
    http: (name: string, o: { handler: Handler; methods: string[]; route: string }) => {
      registered.set(name, o);
    },
  },
}));
vi.mock('@azure/data-tables', () => ({ TableClient: { fromConnectionString: (cs: string, n: string) => fromConnectionString(cs, n) } }));
vi.mock('@azure/communication-email', () => ({ EmailClient: class {} }));

const savedEnv = { ...process.env };
const ctx = { log: vi.fn() };
const request = (method: string, headers: Record<string, string> = {}) => ({
  method,
  headers: new Map<string, string>(Object.entries(headers)),
  text: () => Promise.resolve(''),
  query: new URLSearchParams(),
  params: {},
  url: 'https://example.test/mcp',
});

async function load() {
  vi.resetModules();
  registered.clear();
  await import('./main.js');
}

beforeEach(() => {
  createTable.mockClear();
  getEntity.mockClear();
  fromConnectionString.mockClear();
  ctx.log.mockClear();
  delete process.env.STORAGE_CONNECTION_STRING;
  delete process.env.SITE_ORIGIN;
  delete process.env.MCP_RESOURCE_URL;
});
afterEach(() => {
  process.env = { ...savedEnv };
});

describe('connector registration', () => {
  it('registers the mcp route and both protected-resource metadata routes', async () => {
    await load();
    expect(registered.get('mcp')).toMatchObject({ methods: ['GET', 'POST', 'DELETE'], route: 'mcp' });
    expect(registered.get('oauth-protected-resource')?.route).toBe('.well-known/oauth-protected-resource');
    expect(registered.get('oauth-protected-resource-mcp')?.route).toBe('.well-known/oauth-protected-resource/mcp');
  });
});

describe('protectedResourceHandler', () => {
  it('serves cacheable metadata naming the configured resource and issuer', async () => {
    process.env.MCP_RESOURCE_URL = 'https://mcp.example.test/mcp/';
    process.env.SITE_ORIGIN = 'https://site.example.test/';
    await load();
    const res = await registered.get('oauth-protected-resource')!.handler(request('GET'), ctx);
    expect(res.status).toBe(200);
    expect(res.headers?.['Cache-Control']).toBe('public, max-age=3600');
    expect(res.jsonBody).toMatchObject({ resource: 'https://mcp.example.test/mcp', authorization_servers: ['https://site.example.test'] });
  });

  it('falls back to the site origin and the hostname-based resource', async () => {
    process.env.WEBSITE_HOSTNAME = 'func.example.test';
    await load();
    const res = await registered.get('oauth-protected-resource')!.handler(request('GET'), ctx);
    expect(res.jsonBody).toMatchObject({
      resource: 'https://func.example.test/mcp',
      authorization_servers: ['https://kingdavidconsulting.com'],
    });
  });
});

describe('mcpHandler', () => {
  it('answers 503 not_configured and builds no table client when STORAGE_CONNECTION_STRING is missing', async () => {
    await load();
    const res = await registered.get('mcp')!.handler(request('POST', { authorization: 'Bearer abc' }), ctx);
    expect(res.status).toBe(503);
    expect(res.jsonBody).toEqual({ error: 'not_configured' });
    expect(fromConnectionString).not.toHaveBeenCalled();
    expect(createTable).not.toHaveBeenCalled();
  });

  it('opens the auth table once and caches the store across requests', async () => {
    process.env.STORAGE_CONNECTION_STRING = 'UseDevelopmentStorage=true';
    await load();
    const call = () => registered.get('mcp')!.handler(request('POST', { authorization: 'Bearer abc' }), ctx);
    expect((await call()).status).toBe(401);
    expect(fromConnectionString).toHaveBeenCalledTimes(1);
    expect(fromConnectionString).toHaveBeenCalledWith('UseDevelopmentStorage=true', AUTH_TABLE);
    expect(createTable).toHaveBeenCalledTimes(1);
    expect((await call()).status).toBe(401);
    expect(getEntity).toHaveBeenCalledTimes(2);
    expect(fromConnectionString).toHaveBeenCalledTimes(1);
    expect(createTable).toHaveBeenCalledTimes(1);
  });

  it('opens one auth table for two concurrent cold calls', async () => {
    process.env.STORAGE_CONNECTION_STRING = 'x';
    await load();
    const call = () => registered.get('mcp')!.handler(request('POST', { authorization: 'Bearer abc' }), ctx);
    const results = await Promise.all([call(), call()]);
    expect(results.map((r) => r.status)).toEqual([401, 401]);
    expect(fromConnectionString).toHaveBeenCalledTimes(1);
    expect(createTable).toHaveBeenCalledTimes(1);
  });

  it('forgets a rejected auth open so the next call retries', async () => {
    process.env.STORAGE_CONNECTION_STRING = 'x';
    await load();
    fromConnectionString.mockImplementationOnce(() => {
      throw new Error('bad connection string');
    });
    const call = () => registered.get('mcp')!.handler(request('POST', { authorization: 'Bearer abc' }), ctx);
    expect((await call()).status).toBe(500);
    expect((await call()).status).toBe(401);
    expect(fromConnectionString).toHaveBeenCalledTimes(2);
  });

  it('answers 500 server_error when the request cannot be read', async () => {
    await load();
    const bad = { ...request('POST'), text: () => Promise.reject(new Error('boom')) };
    const res = await registered.get('mcp')!.handler(bad, ctx);
    expect(res.status).toBe(500);
    expect(res.jsonBody).toEqual({ error: 'server_error' });
  });
});

describe('outreach store cache', () => {
  const grant = {
    userId: 'u',
    clientId: 'c',
    redirectUri: 'https://claude.ai/cb',
    resource: 'https://mcp.example.test/mcp',
    scope: 'leads',
    expiresAt: Date.now() + 60_000,
  };
  const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'find_leads', arguments: {} } });
  const find = () =>
    registered.get('mcp')!.handler({ ...request('POST', { authorization: 'Bearer abc' }), text: () => Promise.resolve(body) }, ctx);
  const expectOk = (res: Res) => {
    expect(res).toMatchObject({ status: 200, jsonBody: { result: { content: [{ type: 'text' }] } } });
    expect(JSON.stringify(res.jsonBody)).not.toContain('isError');
  };
  const tables = () => fromConnectionString.mock.calls.map((c) => c[1]);

  beforeEach(async () => {
    process.env.STORAGE_CONNECTION_STRING = 'x';
    process.env.MCP_RESOURCE_URL = 'https://mcp.example.test/mcp';
    getEntity.mockResolvedValue({ data: JSON.stringify(grant) });
    await load();
  });
  afterEach(() => {
    createTable.mockReset().mockResolvedValue({});
    getEntity.mockReset().mockRejectedValue({ statusCode: 404 });
  });

  it('builds the store once across two tool calls', async () => {
    expectOk(await find());
    expectOk(await find());
    expect(tables()).toEqual([AUTH_TABLE, 'outreachleads', 'outreachactivities']);
  });

  it('builds the store once for two concurrent cold calls', async () => {
    // The token hash finishes off the microtask queue, so hold each table open long enough for both calls to reach the store.
    createTable.mockImplementation(() => new Promise((resolve) => setTimeout(resolve, 20)));
    for (const res of await Promise.all([find(), find()])) expectOk(res);
    expect(tables()).toEqual([AUTH_TABLE, 'outreachleads', 'outreachactivities']);
    expect(createTable).toHaveBeenCalledTimes(3);
  });

  it('forgets a rejected store open so the next call retries', async () => {
    const build = fromConnectionString.getMockImplementation()!;
    fromConnectionString.mockImplementationOnce(build).mockImplementationOnce(() => {
      throw new Error('bad connection string');
    });
    expect(JSON.stringify(await find())).toMatch(/isError|server_error/);
    expectOk(await find());
    expect(tables()).toEqual([AUTH_TABLE, 'outreachleads', 'outreachleads', 'outreachactivities']);
  });
});

describe('protectedResourceHandler failure', () => {
  afterEach(() => {
    vi.doUnmock('./server.js');
  });

  it('rejects, rather than throwing synchronously, when building the metadata throws', async () => {
    vi.doMock('./server.js', () => ({
      handleMcp: vi.fn(),
      protectedResourceMetadata: () => {
        throw new Error('boom');
      },
    }));
    await load();
    await expect(registered.get('oauth-protected-resource')!.handler(request('GET'), ctx)).rejects.toThrow('boom');
  });
});
