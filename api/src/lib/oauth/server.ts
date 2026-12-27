// OAuth 2.1 authorization server for the Claude lead connector, served by the site's API.
// SDK-free: (req, deps) => response. Only a signed-in site admin can approve a connection.
//
//   GET  /.well-known/oauth-authorization-server  static metadata (app/public, see authorizationServerMetadata)
//   POST /api/oauth/register    dynamic client registration (RFC 7591), public clients only
//   GET  /api/oauth/authorize   sign-in check, then a consent page
//   POST /api/oauth/authorize   Allow or Cancel from the consent page → redirect with code or error
//   POST /api/oauth/token       authorization_code (PKCE S256 required) or refresh_token (rotated)
//
// Logs carry only operation names and status codes: never tokens, codes, user ids or emails.
import { createHash } from 'node:crypto';
import { safeParse } from 'valibot';
import { oauthFormBodySchema, oauthRegisterBodySchema } from '../../shared/schemas.js';
import { readPrincipal, ADMIN_ROLE } from '../outreach/auth.js';
import { newToken, type AuthRecord, type AuthStore, type Grant } from './store.js';

export const OAUTH_ROUTES = {
  register: 'oauth/register',
  authorize: 'oauth/authorize',
  token: 'oauth/token',
} as const;

export const OAUTH_SCOPE = 'leads';
export const PENDING_TTL_MS = 10 * 60 * 1000;
export const CODE_TTL_MS = 5 * 60 * 1000;
export const ACCESS_TTL_MS = 60 * 60 * 1000;
export const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;

/** Claude's own OAuth callbacks. Loopback callbacks (Claude Code) are allowed on any port. */
const CLAUDE_CALLBACK_HOSTS = ['claude.ai', 'claude.com'];
const CLAUDE_CALLBACK_PATH = '/api/mcp/auth_callback';
const LOOPBACK_HOSTS = ['localhost', '127.0.0.1'];
const LOOPBACK_PATH = '/callback';

const CLIENT_ID_RE = /^kdc-[0-9a-f]{32}$/;
const PKCE_RE = /^[A-Za-z0-9._~-]{43,128}$/;
const MAX_REDIRECT_URIS = 5;

export interface OAuthConfig {
  /** Site origin, e.g. https://kingdavidconsulting.com (no trailing slash). */
  issuer: string;
  /** The connector's MCP URL (MCP_RESOURCE_URL). Unset → the connector is not set up. */
  resource: string | undefined;
}

export interface OAuthReq {
  method: string;
  /** Full request URL, query included. */
  url: string;
  headers: Record<string, string>;
  text?: string;
  tooLarge?: boolean;
}

export interface OAuthRes {
  status: number;
  headers?: Record<string, string>;
  body?: string;
  jsonBody?: unknown;
}

export interface OAuthDeps {
  config: OAuthConfig;
  getStore(): Promise<AuthStore | null>;
  now(): number;
  log(...a: unknown[]): void;
}

// ---------------------------------------------------------------------------
// Metadata and client rules
// ---------------------------------------------------------------------------

/** RFC 8414 metadata. app/public/.well-known/oauth-authorization-server.json must equal this for the production issuer. */
export function authorizationServerMetadata(issuer: string) {
  return {
    issuer,
    authorization_endpoint: `${issuer}/api/${OAUTH_ROUTES.authorize}`,
    token_endpoint: `${issuer}/api/${OAUTH_ROUTES.token}`,
    registration_endpoint: `${issuer}/api/${OAUTH_ROUTES.register}`,
    response_types_supported: ['code'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: ['none'],
    scopes_supported: [OAUTH_SCOPE],
  };
}

/** Only Claude's callback on claude.ai or claude.com, or a loopback /callback on any port. */
export function isAllowedRedirectUri(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 512) return false;
  let u: URL;
  try {
    u = new URL(value);
  } catch {
    return false;
  }
  if (u.username || u.password || u.hash || u.search) return false;
  if (u.protocol === 'https:') {
    return CLAUDE_CALLBACK_HOSTS.includes(u.hostname) && !u.port && u.pathname === CLAUDE_CALLBACK_PATH;
  }
  if (u.protocol === 'http:') return LOOPBACK_HOSTS.includes(u.hostname) && u.pathname === LOOPBACK_PATH;
  return false;
}

/** Stateless client id: the same redirect URIs always get the same id. */
export function clientIdFor(redirectUris: readonly string[]): string {
  const canonical = JSON.stringify([...new Set(redirectUris)].sort());
  return `kdc-${createHash('sha256').update(canonical, 'utf8').digest('hex').slice(0, 32)}`;
}

const pkceS256 = (verifier: string): string => createHash('sha256').update(verifier, 'ascii').digest('base64url');

// ---------------------------------------------------------------------------
// Responses
// ---------------------------------------------------------------------------

const JSON_HEADERS = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Pragma: 'no-cache' };

const jsonRes = (status: number, body: unknown): OAuthRes => ({ status, headers: { ...JSON_HEADERS }, jsonBody: body });

const oauthError = (status: number, error: string, description?: string): OAuthRes =>
  jsonRes(status, description ? { error, error_description: description } : { error });

const escapeHtml = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const PAGE_HEADERS = {
  'Content-Type': 'text/html; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Frame-Options': 'DENY',
  // No form-action: browsers apply it to the redirect back to Claude after Allow.
  'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'",
  'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex, nofollow',
};

function page(status: number, title: string, inner: string): OAuthRes {
  const body = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)} · King David Consulting LLC</title>
<style>body{font-family:system-ui,sans-serif;max-width:32rem;margin:3rem auto;padding:0 1rem;line-height:1.5;color:#1a1a1a}
button{font:inherit;padding:.6rem 1.2rem;margin-right:.5rem;border-radius:.4rem;border:1px solid #555;background:#fff;cursor:pointer}
button[value=approve]{background:#1d3557;color:#fff;border-color:#1d3557}ul{padding-left:1.2rem}.muted{color:#555;font-size:.9rem}</style>
</head><body><h1>${escapeHtml(title)}</h1>${inner}</body></html>`;
  return { status, headers: { ...PAGE_HEADERS }, body };
}

const message = (status: number, title: string, text: string): OAuthRes => page(status, title, `<p>${escapeHtml(text)}</p>`);

function redirectTo(location: string): OAuthRes {
  return { status: 302, headers: { Location: location, 'Cache-Control': 'no-store' } };
}

/** Redirect back to the client with params (state and iss included per RFC 9207). */
function backToClient(redirectUri: string, params: Record<string, string>, state: string | undefined, issuer: string): OAuthRes {
  const u = new URL(redirectUri);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  if (state) u.searchParams.set('state', state);
  u.searchParams.set('iss', issuer);
  return redirectTo(u.toString());
}

/** A thrown store failure becomes `onError`; the log carries the operation and status code only. */
async function guarded(deps: OAuthDeps, opName: string, onError: () => OAuthRes, fn: () => Promise<OAuthRes>): Promise<OAuthRes> {
  try {
    return await fn();
  } catch (err) {
    const e = err as { statusCode?: unknown; code?: unknown; name?: unknown } | null;
    deps.log(`oauth: ${opName} failed`, e?.statusCode ?? e?.code ?? e?.name ?? 'unknown');
    return onError();
  }
}

function formBody(req: OAuthReq): Record<string, string> {
  const ct = (req.headers['content-type'] ?? '').split(';')[0]?.trim().toLowerCase();
  if (ct === 'application/x-www-form-urlencoded') return Object.fromEntries(new URLSearchParams(req.text ?? ''));
  if (ct === 'application/json') {
    try {
      const parsed = safeParse(oauthFormBodySchema, JSON.parse(req.text ?? ''));
      if (parsed.success) return parsed.output;
    } catch {
      return {};
    }
  }
  return {};
}

// ---------------------------------------------------------------------------
// POST /api/oauth/register
// ---------------------------------------------------------------------------

// async so a synchronous throw becomes a rejected promise; there is nothing to await.
// eslint-disable-next-line @typescript-eslint/require-await
export async function handleRegister(req: OAuthReq): Promise<OAuthRes> {
  return registerClient(req);
}

function registerClient(req: OAuthReq): OAuthRes {
  if (req.method !== 'POST') return { status: 405, headers: { Allow: 'POST', 'Cache-Control': 'no-store' } };
  if (req.tooLarge) return oauthError(413, 'invalid_client_metadata', 'Request body too large');
  let raw: unknown;
  try {
    raw = JSON.parse(req.text ?? '');
  } catch {
    return oauthError(400, 'invalid_client_metadata', 'Body must be JSON');
  }
  const parsed = safeParse(oauthRegisterBodySchema, raw);
  if (!parsed.success) return oauthError(400, 'invalid_client_metadata');
  const body = parsed.output;
  const uris = body.redirect_uris;
  if (!Array.isArray(uris) || uris.length === 0 || uris.length > MAX_REDIRECT_URIS || !uris.every(isAllowedRedirectUri)) {
    return oauthError(400, 'invalid_redirect_uri', 'Only Claude callback URLs are accepted');
  }
  const method = body.token_endpoint_auth_method;
  if (method !== undefined && method !== 'none') {
    return oauthError(400, 'invalid_client_metadata', 'Only public clients (token_endpoint_auth_method none)');
  }
  const name = typeof body.client_name === 'string' ? body.client_name.slice(0, 100) : 'Claude';
  return jsonRes(201, {
    client_id: clientIdFor(uris),
    client_name: name,
    redirect_uris: uris,
    grant_types: ['authorization_code', 'refresh_token'],
    response_types: ['code'],
    token_endpoint_auth_method: 'none',
  });
}

// ---------------------------------------------------------------------------
// /api/oauth/authorize
// ---------------------------------------------------------------------------

const NOT_SET_UP = (): OAuthRes =>
  message(
    503,
    'Connector not set up',
    'The Claude connector is not set up on this site yet. The site owner can finish it by deploying the site.',
  );

const EXPIRED = (): OAuthRes =>
  message(400, 'Request expired', 'This connection request expired or was already used. Start the connection again from Claude.');

const SERVER_ERROR = (): OAuthRes => message(500, 'Something went wrong', 'The site could not finish this request. Please try again.');

function describeClient(redirectUri: string): string {
  const host = new URL(redirectUri).hostname;
  return LOOPBACK_HOSTS.includes(host) ? 'Claude on this computer (Claude Code)' : `Claude (${host})`;
}

export async function handleAuthorize(req: OAuthReq, deps: OAuthDeps): Promise<OAuthRes> {
  if (req.method === 'GET') return authorizeGet(req, deps);
  if (req.method === 'POST') return authorizePost(req, deps);
  return { status: 405, headers: { Allow: 'GET, POST', 'Cache-Control': 'no-store' } };
}

async function authorizeGet(req: OAuthReq, deps: OAuthDeps): Promise<OAuthRes> {
  const { issuer, resource } = deps.config;
  if (!resource) return NOT_SET_UP();
  const url = new URL(req.url);
  const q = url.searchParams;
  const clientId = q.get('client_id') ?? '';
  const redirectUri = q.get('redirect_uri') ?? '';
  // Never redirect to an unchecked URI: show the error here instead.
  if (!CLIENT_ID_RE.test(clientId) || !isAllowedRedirectUri(redirectUri)) {
    return message(400, 'Unknown app', 'This connection request did not come from Claude, so it was not opened.');
  }
  const state = q.get('state') ?? undefined;
  const back = (error: string, description: string) => backToClient(redirectUri, { error, error_description: description }, state, issuer);
  if (q.get('response_type') !== 'code') return back('unsupported_response_type', 'response_type must be code');
  const challenge = q.get('code_challenge') ?? '';
  if (!PKCE_RE.test(challenge) || q.get('code_challenge_method') !== 'S256') {
    return back('invalid_request', 'PKCE with S256 is required');
  }
  const requested = q.get('resource');
  if (requested && requested.replace(/\/$/, '') !== resource.replace(/\/$/, '')) {
    return back('invalid_target', 'Unknown resource');
  }
  const scope = q.get('scope');
  if (
    scope &&
    !scope
      .split(' ')
      .filter(Boolean)
      .every((s) => s === OAUTH_SCOPE)
  ) {
    return back('invalid_scope', `Only the ${OAUTH_SCOPE} scope is available`);
  }

  const principal = readPrincipal(req.headers);
  if (!principal) {
    // Sign in with Microsoft, then come back to this same request.
    const target = `${url.pathname}${url.search}`;
    return redirectTo(`/.auth/login/aad?post_login_redirect_uri=${encodeURIComponent(target)}`);
  }
  if (!principal.userRoles.some((r) => r.toLowerCase() === ADMIN_ROLE)) {
    return message(403, 'Admins only', 'This account is not an admin of this site, so it cannot connect Claude to the outreach admin.');
  }

  return guarded(deps, 'authorize', SERVER_ERROR, async () => {
    const store = await deps.getStore();
    if (!store) return SERVER_ERROR();
    const nonce = newToken();
    const pending: AuthRecord = {
      userId: principal.userId,
      clientId,
      redirectUri,
      resource,
      scope: OAUTH_SCOPE,
      codeChallenge: challenge,
      expiresAt: deps.now() + PENDING_TTL_MS,
    };
    if (state) pending.state = state;
    await store.put('pending', nonce, pending);
    const who = principal.userDetails ? `<p class="muted">Signed in as ${escapeHtml(principal.userDetails)}.</p>` : '';
    return page(
      200,
      'Connect Claude to your outreach admin?',
      `<p><strong>${escapeHtml(describeClient(redirectUri))}</strong> is asking to use your outreach leads. If you allow it, Claude can:</p>
<ul><li>look up leads and their notes</li><li>add new leads (duplicates are skipped)</li><li>add notes to a lead</li></ul>
<p>It can't send email, change a lead's details or delete anything.</p>${who}
<form method="post" action="/api/${OAUTH_ROUTES.authorize}">
<input type="hidden" name="request" value="${escapeHtml(nonce)}">
<button type="submit" name="decision" value="approve">Allow</button>
<button type="submit" name="decision" value="deny">Cancel</button>
</form>`,
    );
  });
}

async function authorizePost(req: OAuthReq, deps: OAuthDeps): Promise<OAuthRes> {
  if (req.tooLarge) return EXPIRED();
  // The consent form posts from this site only; a cross-site post is refused outright.
  if ((req.headers['sec-fetch-site'] ?? '').toLowerCase() === 'cross-site') {
    return message(403, 'Not allowed', 'This request did not come from this site.');
  }
  const principal = readPrincipal(req.headers);
  if (!principal || !principal.userRoles.some((r) => r.toLowerCase() === ADMIN_ROLE)) {
    return message(403, 'Admins only', 'Sign in as a site admin to connect Claude.');
  }
  const form = formBody(req);
  const nonce = form.request ?? '';
  if (!nonce || nonce.length > 100) return EXPIRED();
  return guarded(deps, 'consent', SERVER_ERROR, async () => {
    const store = await deps.getStore();
    if (!store) return SERVER_ERROR();
    const pending = await store.take('pending', nonce, deps.now());
    // The request must be finished by the same admin who opened it.
    if (!pending || pending.userId !== principal.userId || !pending.codeChallenge) return EXPIRED();
    const { issuer } = deps.config;
    if (form.decision !== 'approve') {
      return backToClient(
        pending.redirectUri,
        { error: 'access_denied', error_description: 'The site admin cancelled' },
        pending.state,
        issuer,
      );
    }
    const code = newToken();
    const { state, ...rest } = pending;
    await store.put('code', code, { ...rest, expiresAt: deps.now() + CODE_TTL_MS });
    return backToClient(pending.redirectUri, { code }, state, issuer);
  });
}

// ---------------------------------------------------------------------------
// POST /api/oauth/token
// ---------------------------------------------------------------------------

async function issueTokens(store: AuthStore, grant: Grant, nowMs: number): Promise<OAuthRes> {
  const accessToken = newToken();
  const refreshToken = newToken();
  await store.put('access', accessToken, { ...grant, expiresAt: nowMs + ACCESS_TTL_MS });
  await store.put('refresh', refreshToken, { ...grant, expiresAt: nowMs + REFRESH_TTL_MS });
  return jsonRes(200, {
    access_token: accessToken,
    token_type: 'Bearer',
    expires_in: Math.floor(ACCESS_TTL_MS / 1000),
    refresh_token: refreshToken,
    scope: grant.scope,
  });
}

const grantOf = (r: AuthRecord): Grant => ({
  userId: r.userId,
  clientId: r.clientId,
  redirectUri: r.redirectUri,
  resource: r.resource,
  scope: r.scope,
});

export async function handleToken(req: OAuthReq, deps: OAuthDeps): Promise<OAuthRes> {
  if (req.method !== 'POST') return { status: 405, headers: { Allow: 'POST', 'Cache-Control': 'no-store' } };
  if (req.tooLarge) return oauthError(413, 'invalid_request', 'Request body too large');
  const form = formBody(req);
  const grantType = form.grant_type ?? '';
  const clientId = form.client_id ?? '';
  if (grantType !== 'authorization_code' && grantType !== 'refresh_token') return oauthError(400, 'unsupported_grant_type');
  // 400, not 401: the site maps 401 responses to its sign-in page.
  if (!CLIENT_ID_RE.test(clientId)) return oauthError(400, 'invalid_client');
  const invalidGrant = () => oauthError(400, 'invalid_grant');

  return guarded(
    deps,
    'token',
    () => oauthError(500, 'server_error'),
    async () => {
      const store = await deps.getStore();
      if (!store) return oauthError(500, 'server_error');
      const now = deps.now();

      if (grantType === 'authorization_code') {
        const code = form.code ?? '';
        const verifier = form.code_verifier ?? '';
        if (!code || code.length > 100 || !PKCE_RE.test(verifier)) return oauthError(400, 'invalid_request');
        const rec = await store.take('code', code, now);
        if (!rec || rec.clientId !== clientId || rec.redirectUri !== (form.redirect_uri ?? '')) return invalidGrant();
        if (!rec.codeChallenge || pkceS256(verifier) !== rec.codeChallenge) return invalidGrant();
        if (form.resource && form.resource.replace(/\/$/, '') !== rec.resource.replace(/\/$/, '')) return oauthError(400, 'invalid_target');
        return issueTokens(store, grantOf(rec), now);
      }

      const refresh = form.refresh_token ?? '';
      if (!refresh || refresh.length > 100) return oauthError(400, 'invalid_request');
      const rec = await store.take('refresh', refresh, now);
      if (!rec || rec.clientId !== clientId) return invalidGrant();
      return issueTokens(store, grantOf(rec), now);
    },
  );
}
