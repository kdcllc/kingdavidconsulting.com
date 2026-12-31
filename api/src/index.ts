// Azure Functions v4 entry: wires real clients to the SDK-free handlers.
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { EmailClient } from '@azure/communication-email';
import { TableClient } from '@azure/data-tables';
import { app, type HttpRequest, type HttpResponseInit, type InvocationContext } from '@azure/functions';
import { createGeoLookup } from './lib/analytics/geoip.js';
import { handleHit, type HitDeps } from './lib/analytics/hit.js';
import { handleReport } from './lib/analytics/report.js';
import { runRetention } from './lib/analytics/retention.js';
import { createSaltProvider } from './lib/analytics/salt.js';
import { createAnalyticsStore, type AnalyticsStore } from './lib/analytics/store.js';
import { fail, handleChallenge, handleContact, type ContactDeps } from './lib/handlers.js';
import { json, parseBody, redirect, toReq, toResponse, wantsJson } from './lib/http.js';
import { createMailer, type EmailClientLike } from './lib/mailer.js';
import { createNonceStore, NONCE_TABLE, type NonceTableLike } from './lib/nonces.js';
import {
  handleAuthorize,
  handleRegister,
  handleToken,
  OAUTH_ROUTES,
  type OAuthDeps,
  type OAuthReq,
  type OAuthRes,
} from './lib/oauth/server.js';
import { AUTH_TABLE, createAuthStore, type AuthStore } from './lib/oauth/store.js';
import { readEmailConfig } from './lib/outreach/email.js';
import { OUTREACH_HANDLERS, type EmailSender, type OutreachHandler } from './lib/outreach/handlers.js';
import { recordInquiry } from './lib/outreach/inquiry.js';
import { error as outreachError } from './lib/outreach/respond.js';
import { ACTIVITIES_TABLE, createOutreachStore, LEADS_TABLE, type OutreachStore } from './lib/outreach/store.js';
import { handleUnsubscribe } from './lib/outreach/unsubscribe.js';
import { createRateLimiter, type TableLike } from './lib/ratelimit.js';
import { ensureTable } from './lib/tables.js';
import { handleWaitlistEntry, handleWaitlistList, handleWaitlistPromote, type WaitlistAdminHandler } from './lib/waitlist/admin.js';
import { handleWaitlist, type WaitlistDeps } from './lib/waitlist/signup.js';
import { createWaitlistStore, WAITLIST_TABLE, type WaitlistStore } from './lib/waitlist/store.js';
import {
  BLOG_POSTS_MANIFEST_FILE,
  DAILY_TABLE,
  dayKey,
  HITS_TABLE,
  parseBlogPostsManifest,
  REPORT_PATH,
  SALTS_TABLE,
  type BlogPostMeta,
} from './shared/analytics.js';
import { STATUS } from './shared/contract.js';
import { OUTREACH_FUNCTION_ROUTES } from './shared/outreach.js';
import { WAITLIST_ENTRY_METHODS, WAITLIST_FUNCTION_ROUTES } from './shared/waitlist.js';

const REQUIRED = [
  'ACS_CONNECTION_STRING',
  'STORAGE_CONNECTION_STRING',
  'MAIL_FROM',
  'CONTACT_TO',
  'IP_HASH_SALT',
  'CHALLENGE_SECRET',
] as const;

type Log = (...a: unknown[]) => void;
type Base = { config: ContactDeps['config']; client: EmailClientLike; table: TableLike; nonceTable: NonceTableLike };

let cached: Base | undefined;
async function getBase(log: Log): Promise<Base | null> {
  const env = process.env;
  const missing = REQUIRED.filter((n) => !env[n]);
  if (missing.length) {
    log(`missing app setting(s): ${missing.join(', ')}`);
    return null;
  }
  if (!cached) {
    const t = TableClient.fromConnectionString(env.STORAGE_CONNECTION_STRING!, 'ratelimits');
    await ensureTable(t, 'ratelimits', log);
    const nt = TableClient.fromConnectionString(env.STORAGE_CONNECTION_STRING!, NONCE_TABLE);
    await ensureTable(nt, NONCE_TABLE, log);
    cached = {
      config: {
        mailFrom: env.MAIL_FROM!,
        contactTo: env.CONTACT_TO!,
        ipSalt: env.IP_HASH_SALT!,
        challengeSecret: env.CHALLENGE_SECRET!,
      },
      client: new EmailClient(env.ACS_CONNECTION_STRING!, { retryOptions: { maxRetries: 0 } }),
      table: t,
      nonceTable: nt,
    };
  }
  return cached;
}

async function contactHandler(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  const log: Log = (...a) => context.log(...a);
  const req = await toReq(request);
  if (req.tooLarge) return toResponse(fail(req, 413, 'invalid'));
  try {
    const base = await getBase(log);
    if (!base) return toResponse(fail(req, 500, 'server'));
    const deps: ContactDeps = {
      mailer: createMailer({ client: base.client, log }),
      limiter: createRateLimiter({ table: base.table, now: () => Date.now(), log }),
      nonces: createNonceStore({ table: base.nonceTable, now: () => Date.now(), log }),
      now: () => Date.now(),
      config: base.config,
      log,
      recordInquiry: async (input, nowIso) => {
        const store = await getOutreachStore(log); // logs the missing setting itself
        if (store) await recordInquiry(store, input, nowIso);
      },
    };
    return toResponse(await handleContact(req, deps));
  } catch (err) {
    const e = err as { statusCode?: number; code?: string; name?: string };
    log('handler failed', e?.statusCode ?? e?.code ?? e?.name);
    return toResponse(wantsJson(req.headers.accept) ? json(500, { ok: false, error: 'server' }) : redirect(STATUS.error.path));
  }
}

export async function challengeHandler(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  const log: Log = (...a) => context.log(...a);
  try {
    const secret = process.env.CHALLENGE_SECRET;
    if (!secret) {
      log('missing app setting(s): CHALLENGE_SECRET');
      return toResponse(json(500, { ok: false, error: 'server' }));
    }
    const req = await toReq(request);
    return toResponse(handleChallenge(req, { secret, now: () => Date.now() }));
  } catch (err) {
    const e = err as { statusCode?: number; code?: string; name?: string };
    log('challenge failed', e?.statusCode ?? e?.code ?? e?.name);
    return toResponse(json(500, { ok: false, error: 'server' }));
  }
}

app.http('contact', { methods: ['POST'], authLevel: 'anonymous', route: 'contact', handler: contactHandler });
app.http('challenge', { methods: ['GET'], authLevel: 'anonymous', route: 'challenge', handler: challengeHandler });

// --- Waitlist sign-up (/api/waitlist, anonymous) -------------------------------
// Needs storage and the anti-spam secrets only: without mail settings the sign-up is still stored.
const WAITLIST_REQUIRED = ['STORAGE_CONNECTION_STRING', 'IP_HASH_SALT', 'CHALLENGE_SECRET'] as const;
const DEFAULT_POSTAL_ADDRESS = 'P.O. Box 201, Monroe, NC 28111';

type WaitlistBase = { store: WaitlistStore; table: TableLike; nonceTable: NonceTableLike };

async function openTable(connectionString: string, name: string, log: Log): Promise<TableClient> {
  const t = TableClient.fromConnectionString(connectionString, name);
  await ensureTable(t, name, log);
  return t;
}

// The admin handlers use this alone: they need storage, not the anti-spam secrets.
// The promise is cached, so concurrent cold calls share one client; a failure is retried by the next call.
let waitlistStore: Promise<WaitlistStore> | undefined;
async function getWaitlistStore(log: Log): Promise<WaitlistStore | null> {
  const cs = process.env.STORAGE_CONNECTION_STRING;
  if (!cs) {
    log('missing app setting(s): STORAGE_CONNECTION_STRING');
    return null;
  }
  waitlistStore ??= openTable(cs, WAITLIST_TABLE, log).then(
    (table) => createWaitlistStore({ table }),
    (err: unknown) => {
      waitlistStore = undefined;
      throw err;
    },
  );
  return waitlistStore;
}

let waitlistBase: WaitlistBase | undefined;
async function getWaitlistBase(log: Log): Promise<WaitlistBase | null> {
  const missing = WAITLIST_REQUIRED.filter((n) => !process.env[n]);
  if (missing.length) {
    log(`missing app setting(s): ${missing.join(', ')}`);
    return null;
  }
  if (!waitlistBase) {
    const cs = process.env.STORAGE_CONNECTION_STRING!;
    const table = await openTable(cs, 'ratelimits', log);
    const nonceTable = await openTable(cs, NONCE_TABLE, log);
    const store = (await getWaitlistStore(log))!; // the connection string was checked above
    waitlistBase = { store, table, nonceTable };
  }
  return waitlistBase;
}

let waitlistEmailClient: EmailClientLike | undefined;
function getWaitlistMailer(log: Log): WaitlistDeps['mailer'] {
  const env = process.env;
  if (!env.ACS_CONNECTION_STRING || !env.MAIL_FROM || !env.CONTACT_TO) return null;
  waitlistEmailClient ??= new EmailClient(env.ACS_CONNECTION_STRING, { retryOptions: { maxRetries: 0 } });
  return createMailer({ client: waitlistEmailClient, log });
}

function waitlistConfig(): WaitlistDeps['config'] {
  const env = process.env;
  return {
    ipSalt: env.IP_HASH_SALT!,
    challengeSecret: env.CHALLENGE_SECRET!,
    mailFrom: env.MAIL_FROM ?? '',
    confirmationFrom: env.OUTREACH_MAIL_FROM || env.MAIL_FROM || '',
    ownerTo: env.CONTACT_TO ?? '',
    replyTo: env.OUTREACH_REPLY_TO || env.CONTACT_TO || '',
    postalAddress: env.OUTREACH_POSTAL_ADDRESS || DEFAULT_POSTAL_ADDRESS,
    siteOrigin: (env.SITE_ORIGIN || 'https://kingdavidconsulting.com').replace(/\/$/, ''),
  };
}

async function waitlistHandler(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  const log: Log = (...a) => context.log(...a);
  try {
    const req = await toReq(request);
    if (req.tooLarge) return toResponse(json(413, { ok: false, error: 'invalid' }));
    const base = await getWaitlistBase(log);
    if (!base) return toResponse(json(500, { ok: false, error: 'server' }));
    const res = await handleWaitlist(
      { ...req, method: request.method },
      {
        store: base.store,
        limiter: createRateLimiter({ table: base.table, now: () => Date.now(), log }),
        nonces: createNonceStore({ table: base.nonceTable, now: () => Date.now(), log }),
        mailer: getWaitlistMailer(log),
        now: () => Date.now(),
        config: waitlistConfig(),
        log,
      },
    );
    return toResponse(res);
  } catch (err) {
    const e = err as { statusCode?: number; code?: string; name?: string };
    log('waitlist failed', e?.statusCode ?? e?.code ?? e?.name);
    return toResponse(json(500, { ok: false, error: 'server' }));
  }
}

app.http('waitlist', { methods: ['POST'], authLevel: 'anonymous', route: WAITLIST_FUNCTION_ROUTES.signup, handler: waitlistHandler });

// --- Outreach admin API (/api/outreach/*) ---------------------------------------
// Uses STORAGE_CONNECTION_STRING only (never getBase), so missing mail/ACS settings never break the admin.
// Auth: SWA routes require the `admin` role and every handler re-checks x-ms-client-principal.

// The promise is cached, as for the waitlist store above.
let outreachStore: Promise<OutreachStore> | undefined;
async function getOutreachStore(log: Log): Promise<OutreachStore | null> {
  const cs = process.env.STORAGE_CONNECTION_STRING;
  if (!cs) {
    log('missing app setting(s): STORAGE_CONNECTION_STRING');
    return null;
  }
  const open = async (): Promise<OutreachStore> => {
    const leads = await openTable(cs, LEADS_TABLE, log);
    const activities = await openTable(cs, ACTIVITIES_TABLE, log);
    return createOutreachStore({ leads, activities });
  };
  outreachStore ??= open().catch((err: unknown) => {
    outreachStore = undefined;
    throw err;
  });
  return outreachStore;
}

// Proposal email: OUTREACH_* settings + UNSUBSCRIBE_SECRET + ACS_CONNECTION_STRING. Missing → null (503).
let outreachEmailClient: EmailClientLike | undefined;
// async so a synchronous throw becomes a rejected promise; there is nothing to await.
// eslint-disable-next-line @typescript-eslint/require-await
async function getOutreachEmail(log: Log): Promise<EmailSender | null> {
  return buildOutreachEmail(log);
}

function buildOutreachEmail(log: Log): EmailSender | null {
  const config = readEmailConfig(process.env);
  const cs = process.env.ACS_CONNECTION_STRING;
  if (!config || !cs) return null;
  if (!outreachEmailClient) {
    outreachEmailClient = new EmailClient(cs, { retryOptions: { maxRetries: 0 } });
  }
  return { config, mailer: createMailer({ client: outreachEmailClient, log }) };
}

function outreachFunction(handler: OutreachHandler) {
  return async (request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> => {
    const log: Log = (...a) => context.log(...a);
    try {
      const req = { ...(await toReq(request)), method: request.method };
      const res = await handler(
        req,
        { id: request.params?.id },
        { getStore: () => getOutreachStore(log), now: () => Date.now(), log, getEmail: () => getOutreachEmail(log) },
      );
      return toResponse(res);
    } catch (err) {
      const e = err as { statusCode?: number; code?: string; name?: string };
      log('outreach failed', e?.statusCode ?? e?.code ?? e?.name);
      return toResponse(outreachError(500, 'Server error'));
    }
  };
}

function registerOutreach(key: keyof typeof OUTREACH_FUNCTION_ROUTES): void {
  const { methods, handler } = OUTREACH_HANDLERS[key];
  app.http(`outreach-${key}`, {
    methods: [...methods],
    authLevel: 'anonymous',
    route: OUTREACH_FUNCTION_ROUTES[key],
    handler: outreachFunction(handler),
  });
}

registerOutreach('leads'); // GET, POST    outreach/leads
registerOutreach('lead'); // PUT, DELETE    outreach/leads/{id}
registerOutreach('activities'); // GET, POST outreach/leads/{id}/activities
registerOutreach('import'); // POST         outreach/import
registerOutreach('emailPreview'); // POST  outreach/leads/{id}/email/preview
registerOutreach('email'); // POST         outreach/leads/{id}/email

// Waitlist admin (/api/outreach/waitlist*), under the same admin rule and checks.
function waitlistAdminFunction(handler: WaitlistAdminHandler) {
  return async (request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> => {
    const log: Log = (...a) => context.log(...a);
    try {
      const req = { ...(await toReq(request)), method: request.method };
      const res = await handler(
        req,
        { id: request.params?.id },
        {
          getWaitlist: () => getWaitlistStore(log),
          getOutreach: () => getOutreachStore(log),
          now: () => Date.now(),
          log,
        },
      );
      return toResponse(res);
    } catch (err) {
      const e = err as { statusCode?: number; code?: string; name?: string };
      log('waitlist admin failed', e?.statusCode ?? e?.code ?? e?.name);
      return toResponse(outreachError(500, 'Server error'));
    }
  };
}

app.http('outreach-waitlist-list', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: WAITLIST_FUNCTION_ROUTES.entries,
  handler: waitlistAdminFunction(handleWaitlistList),
});
app.http('outreach-waitlist-entry', {
  methods: [...WAITLIST_ENTRY_METHODS],
  authLevel: 'anonymous',
  route: WAITLIST_FUNCTION_ROUTES.entry,
  handler: waitlistAdminFunction(handleWaitlistEntry),
});
app.http('outreach-waitlist-promote', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: WAITLIST_FUNCTION_ROUTES.promote,
  handler: waitlistAdminFunction(handleWaitlistPromote),
});

// --- Unsubscribe (/api/unsubscribe, anonymous) ---------------------------------
// GET shows a confirm page; POST (form or RFC 8058 one-click) marks the lead do_not_contact.
export async function unsubscribeHandler(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  const log: Log = (...a) => context.log(...a);
  try {
    const req = await toReq(request);
    const form = req.tooLarge ? {} : parseBody({ contentType: req.headers['content-type'], text: req.text });
    const fromQuery = request.query?.get('t') ?? '';
    const token = fromQuery || (typeof form.t === 'string' ? form.t : '');
    return await handleUnsubscribe(
      { method: request.method, token },
      { secret: process.env.UNSUBSCRIBE_SECRET, getStore: () => getOutreachStore(log), now: () => Date.now(), log },
    );
  } catch (err) {
    const e = err as { statusCode?: number; code?: string; name?: string };
    log('unsubscribe failed', e?.statusCode ?? e?.code ?? e?.name);
    return { status: 500, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }, body: 'Server error' };
  }
}

app.http('unsubscribe', { methods: ['GET', 'POST'], authLevel: 'anonymous', route: 'unsubscribe', handler: unsubscribeHandler });

// --- Claude connector sign-in (/api/oauth/*, anonymous) ----------------------------
// OAuth for the lead connector's MCP server, which runs on its own Function App. Only a
// signed-in site admin can approve a connection; tokens are stored hashed in the mcpauth table.
// The promise is cached, as for the outreach store above.
let authStore: Promise<AuthStore> | undefined;
async function getAuthStore(log: Log): Promise<AuthStore | null> {
  const cs = process.env.STORAGE_CONNECTION_STRING;
  if (!cs) {
    log('missing app setting(s): STORAGE_CONNECTION_STRING');
    return null;
  }
  const open = async (): Promise<AuthStore> => createAuthStore(await openTable(cs, AUTH_TABLE, log));
  authStore ??= open().catch((err: unknown) => {
    authStore = undefined;
    throw err;
  });
  return authStore;
}

function oauthFunction(handler: (req: OAuthReq, deps: OAuthDeps) => Promise<OAuthRes>) {
  return async (request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> => {
    const log: Log = (...a) => context.log(...a);
    try {
      const req: OAuthReq = { ...(await toReq(request)), method: request.method, url: request.url };
      return await handler(req, {
        config: {
          issuer: (process.env.SITE_ORIGIN || 'https://kingdavidconsulting.com').replace(/\/$/, ''),
          resource: process.env.MCP_RESOURCE_URL || undefined,
        },
        getStore: () => getAuthStore(log),
        now: () => Date.now(),
        log,
      });
    } catch (err) {
      const e = err as { statusCode?: number; code?: string; name?: string };
      log('oauth failed', e?.statusCode ?? e?.code ?? e?.name);
      return {
        status: 500,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
        jsonBody: { error: 'server_error' },
      };
    }
  };
}

app.http('oauth-register', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: OAUTH_ROUTES.register,
  handler: oauthFunction((req) => handleRegister(req)),
});
app.http('oauth-authorize', {
  methods: ['GET', 'POST'],
  authLevel: 'anonymous',
  route: OAUTH_ROUTES.authorize,
  handler: oauthFunction(handleAuthorize),
});
app.http('oauth-token', { methods: ['POST'], authLevel: 'anonymous', route: OAUTH_ROUTES.token, handler: oauthFunction(handleToken) });

// --- Page-view analytics (/api/hit anonymous; report under /api/outreach/*) --------
// Uses STORAGE_CONNECTION_STRING only. The promises are cached, as for the outreach store above.
let analyticsStore: Promise<AnalyticsStore> | undefined;
async function getAnalyticsStore(cs: string, log: Log): Promise<AnalyticsStore> {
  const open = async (): Promise<AnalyticsStore> => {
    const hits = await openTable(cs, HITS_TABLE, log);
    const daily = await openTable(cs, DAILY_TABLE, log);
    return createAnalyticsStore({ hits, daily });
  };
  analyticsStore ??= open().catch((err: unknown) => {
    analyticsStore = undefined;
    throw err;
  });
  return analyticsStore;
}

// The city database is added at deploy time; without it locations are blank.
function loadGeo(log: Log): HitDeps['geo'] {
  let data: Buffer | null = null;
  try {
    data = readFileSync(new URL('../data/geoip-city.bin.gz', import.meta.url));
  } catch (err) {
    log('geoip database not loaded', (err as { code?: string }).code);
  }
  return createGeoLookup(data, (message) => log(message));
}

// Written at deploy time from the blog build; read once per instance.
let blogPosts: BlogPostMeta[] | undefined;
function loadBlogPosts(log: Log): BlogPostMeta[] {
  if (blogPosts) return blogPosts;
  try {
    blogPosts = parseBlogPostsManifest(readFileSync(new URL(`../data/${BLOG_POSTS_MANIFEST_FILE}`, import.meta.url), 'utf8'));
  } catch (err) {
    log('blog post manifest not loaded', (err as { code?: string }).code);
    blogPosts = [];
  }
  return blogPosts;
}

type HitBase = Pick<HitDeps, 'store' | 'salt' | 'geo'> & { limits: TableLike };

let hitBase: Promise<HitBase> | undefined;
async function getHitBase(cs: string, log: Log): Promise<HitBase> {
  const open = async (): Promise<HitBase> => {
    const store = await getAnalyticsStore(cs, log);
    const salts = await openTable(cs, SALTS_TABLE, log);
    const limits = await openTable(cs, 'ratelimits', log);
    const salt = createSaltProvider(
      salts,
      () => Date.now(),
      () => randomBytes(32).toString('hex'),
      log,
    );
    return { store, salt, limits, geo: loadGeo(log) };
  };
  hitBase ??= open().catch((err: unknown) => {
    hitBase = undefined;
    throw err;
  });
  return hitBase;
}

let hitStorageWarned = false;
async function hitHandler(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  const log: Log = (...a) => context.log(...a);
  const ignored = { status: 204, headers: { 'Cache-Control': 'no-store' } };
  const cs = process.env.STORAGE_CONNECTION_STRING;
  if (!cs) {
    if (!hitStorageWarned) log('missing app setting(s): STORAGE_CONNECTION_STRING');
    hitStorageWarned = true;
    return ignored;
  }
  try {
    const req = { ...(await toReq(request)), method: request.method };
    const { store, salt, geo, limits } = await getHitBase(cs, log);
    const now = () => Date.now();
    return toResponse(
      await handleHit(req, {
        store,
        salt,
        geo,
        limiter: createRateLimiter({ table: limits, now, limit: 600, windowMs: 3600000, log }),
        now,
        log,
        retention: async () => {
          await runRetention(store, dayKey(now()), undefined, log);
        },
      }),
    );
  } catch (err) {
    const e = err as { statusCode?: number; code?: string; name?: string };
    log('hit failed', e?.statusCode ?? e?.code ?? e?.name);
    return ignored;
  }
}

async function reportHandler(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  const log: Log = (...a) => context.log(...a);
  const headers = Object.fromEntries(request.headers);
  return toResponse(
    await handleReport(
      { method: request.method, headers, query: new URLSearchParams([...request.query]) },
      {
        getStore: async () => {
          const cs = process.env.STORAGE_CONNECTION_STRING;
          if (cs) return getAnalyticsStore(cs, log);
          log('missing app setting(s): STORAGE_CONNECTION_STRING');
          return null;
        },
        posts: () => loadBlogPosts(log),
        now: () => Date.now(),
        log,
      },
    ),
  );
}

app.http('hit', { methods: ['POST'], authLevel: 'anonymous', route: 'hit', handler: hitHandler });
app.http('analytics-report', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: REPORT_PATH.replace('/api/', ''),
  handler: reportHandler,
});
