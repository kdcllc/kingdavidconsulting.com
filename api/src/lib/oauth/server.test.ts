// Unit tests for the connector's OAuth server and its token store (in-memory table, no Azure, no network).
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  ACCESS_TTL_MS,
  CODE_TTL_MS,
  authorizationServerMetadata,
  clientIdFor,
  handleAuthorize,
  handleRegister,
  handleToken,
  isAllowedRedirectUri,
  type OAuthDeps,
  type OAuthReq,
  type OAuthRes,
} from './server.js';
import { createAuthStore, hashToken, type AuthTableLike } from './store.js';

const ISSUER = 'https://site.example.test';
const RESOURCE = 'https://func-mcp.example.test/mcp';
const CALLBACK = 'https://claude.ai/api/mcp/auth_callback';
const VERIFIER = 'v'.repeat(20) + '-verifier-' + 'x'.repeat(20);
const CHALLENGE = createHash('sha256').update(VERIFIER, 'ascii').digest('base64url');

const principal = (roles: string[], userId = 'admin-1') =>
  Buffer.from(JSON.stringify({ identityProvider: 'aad', userId, userDetails: 'owner@example.test', userRoles: roles })).toString('base64');
const ADMIN = principal(['authenticated', 'admin']);

function memoryTable() {
  const rows = new Map<string, Record<string, unknown>>();
  const k = (pk: string, rk: string) => `${pk}|${rk}`;
  const notFound = () => Object.assign(new Error('not found'), { statusCode: 404 });
  const table: AuthTableLike & { rows: typeof rows } = {
    rows,
    getEntity(pk, rk) {
      const e = rows.get(k(pk, rk));
      if (!e) return Promise.reject(notFound());
      return Promise.resolve({ ...e });
    },
    upsertEntity(e) {
      rows.set(k(String(e.partitionKey), String(e.rowKey)), { ...e });
      return Promise.resolve();
    },
    deleteEntity(pk, rk) {
      if (!rows.delete(k(pk, rk))) return Promise.reject(notFound());
      return Promise.resolve();
    },
  };
  return table;
}

function harness(opts: { resource?: string | undefined } = {}) {
  const table = memoryTable();
  const store = createAuthStore(table);
  const logs: unknown[][] = [];
  let now = 1_800_000_000_000;
  const deps: OAuthDeps = {
    config: { issuer: ISSUER, resource: 'resource' in opts ? opts.resource : RESOURCE },
    getStore: () => Promise.resolve(store),
    now: () => now,
    log: (...a) => logs.push(a),
  };
  return { table, store, deps, logs, advance: (ms: number) => (now += ms) };
}

const clientId = clientIdFor([CALLBACK]);

function authorizeUrl(over: Record<string, string | null> = {}): string {
  const p: Record<string, string | null> = {
    response_type: 'code',
    client_id: clientId,
    redirect_uri: CALLBACK,
    code_challenge: CHALLENGE,
    code_challenge_method: 'S256',
    state: 'st-123',
    resource: RESOURCE,
    scope: 'leads',
    ...over,
  };
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(p)) if (v !== null) q.set(k, v);
  return `https://internal.example.test/api/oauth/authorize?${q.toString()}`;
}

const get = (url: string, headers: Record<string, string> = {}): OAuthReq => ({ method: 'GET', url, headers });
const post = (url: string, form: Record<string, string>, headers: Record<string, string> = {}): OAuthReq => ({
  method: 'POST',
  url,
  headers: { 'content-type': 'application/x-www-form-urlencoded', ...headers },
  text: new URLSearchParams(form).toString(),
});

const location = (r: OAuthRes): URL => new URL(r.headers?.Location ?? '', ISSUER);
const nonceFrom = (r: OAuthRes): string => /name="request" value="([^"]+)"/.exec(r.body ?? '')?.[1] ?? '';

/** Runs authorize GET + Allow and returns the code. */
async function approve(h: ReturnType<typeof harness>, over: Record<string, string | null> = {}): Promise<string> {
  const page = await handleAuthorize(get(authorizeUrl(over), { 'x-ms-client-principal': ADMIN }), h.deps);
  expect(page.status).toBe(200);
  const r = await handleAuthorize(
    post(
      'https://internal.example.test/api/oauth/authorize',
      { request: nonceFrom(page), decision: 'approve' },
      { 'x-ms-client-principal': ADMIN },
    ),
    h.deps,
  );
  expect(r.status).toBe(302);
  return location(r).searchParams.get('code') ?? '';
}

const tokenReq = (form: Record<string, string>) => post('https://internal.example.test/api/oauth/token', form);

describe('metadata and client rules', () => {
  it('the static metadata file matches the server for the production issuer', () => {
    const file = new URL('../../../../app/public/.well-known/oauth-authorization-server.json', import.meta.url);
    const onDisk: unknown = JSON.parse(readFileSync(file, 'utf8'));
    expect(onDisk).toEqual(authorizationServerMetadata('https://kingdavidconsulting.com'));
  });

  it('accepts only Claude callbacks and loopback /callback', () => {
    for (const ok of [
      CALLBACK,
      'https://claude.com/api/mcp/auth_callback',
      'http://localhost:53682/callback',
      'http://127.0.0.1/callback',
    ]) {
      expect(isAllowedRedirectUri(ok)).toBe(true);
    }
    for (const bad of [
      'https://evil.example/api/mcp/auth_callback',
      'https://claude.ai.evil.example/api/mcp/auth_callback',
      'http://claude.ai/api/mcp/auth_callback',
      'https://claude.ai:8443/api/mcp/auth_callback',
      'https://claude.ai/api/mcp/auth_callback?x=1',
      'https://claude.ai/other',
      'http://localhost:1/elsewhere',
      'https://user@claude.ai/api/mcp/auth_callback',
      'javascript:alert(1)',
      42,
    ]) {
      expect(isAllowedRedirectUri(bad)).toBe(false);
    }
  });

  it('registers public clients with a stable id and refuses other callbacks', async () => {
    const body = JSON.stringify({ client_name: 'Claude', redirect_uris: [CALLBACK], token_endpoint_auth_method: 'none' });
    const r = await handleRegister({ method: 'POST', url: '', headers: { 'content-type': 'application/json' }, text: body });
    expect(r.status).toBe(201);
    expect(r.jsonBody).toEqual({
      client_id: clientId,
      client_name: 'Claude',
      redirect_uris: [CALLBACK],
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
    });
    const bad = await handleRegister({
      method: 'POST',
      url: '',
      headers: {},
      text: JSON.stringify({ redirect_uris: ['https://evil.example/cb'] }),
    });
    expect(bad).toMatchObject({ status: 400, jsonBody: { error: 'invalid_redirect_uri' } });
    const secret = await handleRegister({
      method: 'POST',
      url: '',
      headers: {},
      text: JSON.stringify({ redirect_uris: [CALLBACK], token_endpoint_auth_method: 'client_secret_basic' }),
    });
    expect(secret).toMatchObject({ status: 400, jsonBody: { error: 'invalid_client_metadata' } });
    expect((await handleRegister({ method: 'GET', url: '', headers: {} })).status).toBe(405);
  });
});

describe('authorize', () => {
  it('says the connector is not set up while MCP_RESOURCE_URL is missing', async () => {
    const h = harness({ resource: undefined });
    const r = await handleAuthorize(get(authorizeUrl(), { 'x-ms-client-principal': ADMIN }), h.deps);
    expect(r.status).toBe(503);
  });

  it('never redirects to an unknown callback or client', async () => {
    const h = harness();
    const cases: Record<string, string>[] = [{ redirect_uri: 'https://evil.example/cb' }, { client_id: 'someone-else' }];
    for (const over of cases) {
      const r = await handleAuthorize(get(authorizeUrl(over), { 'x-ms-client-principal': ADMIN }), h.deps);
      expect(r.status).toBe(400);
      expect(r.headers?.Location).toBeUndefined();
    }
  });

  it('sends request errors back to the client with state and iss', async () => {
    const h = harness();
    const cases: [Record<string, string | null>, string][] = [
      [{ code_challenge: null }, 'invalid_request'],
      [{ code_challenge_method: 'plain' }, 'invalid_request'],
      [{ response_type: 'token' }, 'unsupported_response_type'],
      [{ resource: 'https://other.example/mcp' }, 'invalid_target'],
      [{ scope: 'leads admin' }, 'invalid_scope'],
    ];
    for (const [over, error] of cases) {
      const r = await handleAuthorize(get(authorizeUrl(over), { 'x-ms-client-principal': ADMIN }), h.deps);
      expect(r.status).toBe(302);
      const u = location(r);
      expect(u.origin + u.pathname).toBe(CALLBACK);
      expect(u.searchParams.get('error')).toBe(error);
      expect(u.searchParams.get('state')).toBe('st-123');
      expect(u.searchParams.get('iss')).toBe(ISSUER);
    }
  });

  it('sends a signed-out visitor to sign in and back to the same request', async () => {
    const h = harness();
    const r = await handleAuthorize(get(authorizeUrl()), h.deps);
    expect(r.status).toBe(302);
    const u = location(r);
    expect(u.pathname).toBe('/.auth/login/aad');
    const back = u.searchParams.get('post_login_redirect_uri') ?? '';
    expect(back.startsWith('/api/oauth/authorize?')).toBe(true);
    expect(new URLSearchParams(back.split('?')[1]).get('code_challenge')).toBe(CHALLENGE);
  });

  it('refuses a signed-in user without the admin role', async () => {
    const h = harness();
    const r = await handleAuthorize(get(authorizeUrl(), { 'x-ms-client-principal': principal(['authenticated']) }), h.deps);
    expect(r.status).toBe(403);
    expect(h.table.rows.size).toBe(0);
  });

  it('shows a consent page that cannot be framed and lists what Claude can do', async () => {
    const h = harness();
    const r = await handleAuthorize(get(authorizeUrl(), { 'x-ms-client-principal': ADMIN }), h.deps);
    expect(r.status).toBe(200);
    expect(r.headers?.['X-Frame-Options']).toBe('DENY');
    expect(r.headers?.['Content-Security-Policy']).toContain("frame-ancestors 'none'");
    expect(r.body).toContain("can't send email");
    expect(r.body).toContain('Claude (claude.ai)');
    expect(nonceFrom(r)).toMatch(/^[A-Za-z0-9_-]{43}$/);
    // Only the hash of the request nonce is stored.
    expect([...h.table.rows.keys()]).toEqual([`pending|${await hashToken(nonceFrom(r))}`]);
  });

  it('Allow redirects with a single-use code; Cancel redirects with access_denied', async () => {
    const h = harness();
    const code = await approve(h);
    expect(code).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect([...h.table.rows.keys()].some((k) => k.startsWith('pending|'))).toBe(false);

    const page = await handleAuthorize(get(authorizeUrl(), { 'x-ms-client-principal': ADMIN }), h.deps);
    const deny = await handleAuthorize(
      post('https://x/api/oauth/authorize', { request: nonceFrom(page), decision: 'deny' }, { 'x-ms-client-principal': ADMIN }),
      h.deps,
    );
    expect(location(deny).searchParams.get('error')).toBe('access_denied');
    expect(location(deny).searchParams.get('code')).toBeNull();
  });

  it('refuses a consent post from another admin, a reused or expired request, or a cross-site post', async () => {
    const h = harness();
    const nonce = async () => nonceFrom(await handleAuthorize(get(authorizeUrl(), { 'x-ms-client-principal': ADMIN }), h.deps));
    const send = (n: string, headers: Record<string, string>) =>
      handleAuthorize(post('https://x/api/oauth/authorize', { request: n, decision: 'approve' }, headers), h.deps);

    const n1 = await nonce();
    expect((await send(n1, { 'x-ms-client-principal': principal(['admin'], 'admin-2') })).status).toBe(400);
    expect((await send(n1, { 'x-ms-client-principal': ADMIN })).status).toBe(400); // taken by the failed attempt

    const n2 = await nonce();
    h.advance(11 * 60 * 1000);
    expect((await send(n2, { 'x-ms-client-principal': ADMIN })).status).toBe(400);

    const n3 = await nonce();
    expect((await send(n3, { 'x-ms-client-principal': ADMIN, 'sec-fetch-site': 'cross-site' })).status).toBe(403);
    expect((await send(n3, {})).status).toBe(403);
  });
});

describe('token', () => {
  const exchange = (code: string, over: Record<string, string> = {}) =>
    tokenReq({
      grant_type: 'authorization_code',
      code,
      client_id: clientId,
      redirect_uri: CALLBACK,
      code_verifier: VERIFIER,
      resource: RESOURCE,
      ...over,
    });

  it('exchanges a code with the right PKCE verifier for hashed, expiring tokens', async () => {
    const h = harness();
    const code = await approve(h);
    const r = await handleToken(exchange(code), h.deps);
    expect(r.status).toBe(200);
    expect(r.headers?.['Cache-Control']).toBe('no-store');
    const body = r.jsonBody as { access_token: string; refresh_token: string; expires_in: number; token_type: string; scope: string };
    expect(body).toMatchObject({ token_type: 'Bearer', expires_in: ACCESS_TTL_MS / 1000, scope: 'leads' });
    const access = await h.store.get('access', body.access_token, h.deps.now());
    expect(access).toMatchObject({ userId: 'admin-1', clientId, resource: RESOURCE });
    // Raw tokens are never stored.
    const stored = JSON.stringify([...h.table.rows.entries()]);
    expect(stored).not.toContain(body.access_token);
    expect(stored).not.toContain(body.refresh_token);
    expect(stored).not.toContain(code);
  });

  it('refuses a wrong verifier, client or redirect, and a code used twice or too late', async () => {
    const h = harness();
    const wrong: Record<string, string>[] = [
      { code_verifier: 'w'.repeat(43) },
      { client_id: clientIdFor(['http://localhost/callback']) },
      { redirect_uri: 'http://localhost/callback' },
    ];
    for (const over of wrong) {
      const code = await approve(h);
      expect((await handleToken(exchange(code, over), h.deps)).jsonBody).toEqual({ error: 'invalid_grant' });
    }
    const code = await approve(h);
    expect((await handleToken(exchange(code), h.deps)).status).toBe(200);
    expect((await handleToken(exchange(code), h.deps)).jsonBody).toEqual({ error: 'invalid_grant' });

    const late = await approve(h);
    h.advance(CODE_TTL_MS + 1);
    expect((await handleToken(exchange(late), h.deps)).jsonBody).toEqual({ error: 'invalid_grant' });
  });

  it('rotates refresh tokens and rejects a refresh token used twice', async () => {
    const h = harness();
    const first = (await handleToken(exchange(await approve(h)), h.deps)).jsonBody as { refresh_token: string; access_token: string };
    const refresh = (t: string, id = clientId) => tokenReq({ grant_type: 'refresh_token', refresh_token: t, client_id: id });
    const second = await handleToken(refresh(first.refresh_token), h.deps);
    expect(second.status).toBe(200);
    const body = second.jsonBody as { refresh_token: string; access_token: string };
    expect(body.refresh_token).not.toBe(first.refresh_token);
    expect((await handleToken(refresh(first.refresh_token), h.deps)).jsonBody).toEqual({ error: 'invalid_grant' });
    expect((await handleToken(refresh(body.refresh_token, clientIdFor(['http://127.0.0.1/callback'])), h.deps)).jsonBody).toEqual({
      error: 'invalid_grant',
    });
  });

  it('answers unsupported grants and bad clients with 400, never 401', async () => {
    const h = harness();
    expect(await handleToken(tokenReq({ grant_type: 'client_credentials', client_id: clientId }), h.deps)).toMatchObject({
      status: 400,
      jsonBody: { error: 'unsupported_grant_type' },
    });
    expect(await handleToken(tokenReq({ grant_type: 'authorization_code', client_id: 'x' }), h.deps)).toMatchObject({
      status: 400,
      jsonBody: { error: 'invalid_client' },
    });
  });

  it('logs only the operation and status on a storage failure', async () => {
    const h = harness();
    h.deps.getStore = () => {
      return Promise.reject(Object.assign(new Error('boom secret'), { statusCode: 503 }));
    };
    const r = await handleToken(tokenReq({ grant_type: 'refresh_token', refresh_token: 'abc', client_id: clientId }), h.deps);
    expect(r).toMatchObject({ status: 500, jsonBody: { error: 'server_error' } });
    expect(h.logs).toEqual([['oauth: token failed', 503]]);
  });
});

describe('request body shape (pinned)', () => {
  const reg = (text: string) => handleRegister({ method: 'POST', url: '', headers: { 'content-type': 'application/json' }, text });
  it('register: array, scalar and unparseable bodies keep their errors', async () => {
    for (const text of ['[]', '7', 'null']) {
      const r = await reg(text);
      expect(r.status).toBe(400);
      expect(r.jsonBody).toMatchObject({ error: 'invalid_client_metadata' });
    }
    expect((await reg('{nope')).jsonBody).toMatchObject({ error: 'invalid_client_metadata', error_description: 'Body must be JSON' });
    expect((await reg('{"redirect_uris":"x"}')).jsonBody).toMatchObject({ error: 'invalid_redirect_uri' });
  });
  it('token: a JSON array body is treated as an empty form', async () => {
    const h = harness();
    const r = await handleToken({ method: 'POST', url: '', headers: { 'content-type': 'application/json' }, text: '[1]' }, h.deps);
    const empty = await handleToken({ method: 'POST', url: '', headers: { 'content-type': 'application/json' }, text: '{}' }, h.deps);
    expect(r.status).toBe(empty.status);
    expect(r.jsonBody).toEqual(empty.jsonBody);
  });
});

describe('handleRegister failure', () => {
  it('rejects, rather than throwing synchronously, when reading the request throws', async () => {
    const req: OAuthReq = {
      get method(): string {
        throw new Error('boom');
      },
      url: '',
      headers: {},
    };
    await expect(handleRegister(req)).rejects.toThrow('boom');
  });
});
