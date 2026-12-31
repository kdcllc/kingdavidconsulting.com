// Azure Functions entry for the Claude lead connector's own Function App (Flex Consumption).
// The connector package's package.json points `main` here, and its host.json sets routePrefix ''
// so routes are /mcp and /.well-known/oauth-protected-resource. The site's API (index.ts) never imports this file.
//
// App settings (set by infra/mcp-connector.bicep): STORAGE_CONNECTION_STRING. Optional: SITE_ORIGIN
// (the authorization server, default https://kingdavidconsulting.com) and MCP_RESOURCE_URL
// (default https://$WEBSITE_HOSTNAME/mcp). Blog tools need GITHUB_APP_ID, GITHUB_APP_PRIVATE_KEY,
// GITHUB_APP_INSTALLATION_ID, GITHUB_REPO_OWNER and GITHUB_REPO_NAME.
import { app, type HttpRequest, type HttpResponseInit, type InvocationContext } from '@azure/functions';
import { TableClient } from '@azure/data-tables';
import { createInstallationTokenProvider } from '../lib/github/app.js';
import { createRepoClient } from '../lib/github/repo.js';
import { toReq } from '../lib/http.js';
import { AUTH_TABLE, createAuthStore, type AuthStore } from '../lib/oauth/store.js';
import { ACTIVITIES_TABLE, createOutreachStore, LEADS_TABLE, type OutreachStore } from '../lib/outreach/store.js';
import { ensureTable } from '../lib/tables.js';
import type { BlogDeps } from './blogTools.js';
import { handleMcp, protectedResourceMetadata } from './server.js';

type Log = (...a: unknown[]) => void;

const issuer = (): string => (process.env.SITE_ORIGIN || 'https://kingdavidconsulting.com').replace(/\/$/, '');
const resourceUrl = (): string =>
  (process.env.MCP_RESOURCE_URL || `https://${process.env.WEBSITE_HOSTNAME ?? 'localhost'}/mcp`).replace(/\/$/, '');
const metadataUrl = (): string => `${new URL(resourceUrl()).origin}/.well-known/oauth-protected-resource/mcp`;

async function openTable(cs: string, name: string, log: Log): Promise<TableClient> {
  const t = TableClient.fromConnectionString(cs, name);
  await ensureTable(t, name, log);
  return t;
}

// The promises are cached, so concurrent cold calls build one client; a rejected one is dropped.
let authStore: Promise<AuthStore> | undefined;
async function getAuth(log: Log): Promise<AuthStore | null> {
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

let outreachStore: Promise<OutreachStore> | undefined;
async function getStore(log: Log): Promise<OutreachStore | null> {
  const cs = process.env.STORAGE_CONNECTION_STRING;
  if (!cs) return null;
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

// Cached so the installation token is reused between requests.
let blogDeps: BlogDeps | undefined;
function getBlog(): BlogDeps | null {
  if (blogDeps) return blogDeps;
  const {
    GITHUB_APP_ID: appId,
    GITHUB_APP_PRIVATE_KEY: key,
    GITHUB_APP_INSTALLATION_ID: installationId,
    GITHUB_REPO_OWNER: owner,
    GITHUB_REPO_NAME: repo,
  } = process.env;
  if (!appId || !key || !installationId || !owner || !repo) return null;
  const token = createInstallationTokenProvider({
    appId,
    privateKey: key.replaceAll('\\n', '\n'),
    installationId,
    fetch,
    now: () => Date.now(),
  });
  blogDeps = { repo: createRepoClient({ owner, repo, base: 'master', token, fetch }), fetch };
  return blogDeps;
}

export async function mcpHandler(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  const log: Log = (...a) => context.log(...a);
  try {
    const req = { ...(await toReq(request)), method: request.method };
    return await handleMcp(req, {
      resource: resourceUrl(),
      resourceMetadataUrl: metadataUrl(),
      getAuth: () => getAuth(log),
      getStore: () => getStore(log),
      getBlog: () => Promise.resolve(getBlog()),
      now: () => Date.now(),
      log,
    });
  } catch (err) {
    const e = err as { statusCode?: number; code?: string; name?: string };
    log('mcp failed', e?.statusCode ?? e?.code ?? e?.name);
    return {
      status: 500,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      jsonBody: { error: 'server_error' },
    };
  }
}

// async so a synchronous throw becomes a rejected promise; there is nothing to await.
// eslint-disable-next-line @typescript-eslint/require-await
export async function protectedResourceHandler(): Promise<HttpResponseInit> {
  return {
    status: 200,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=3600', 'Access-Control-Allow-Origin': '*' },
    jsonBody: protectedResourceMetadata(resourceUrl(), issuer()),
  };
}

app.http('mcp', { methods: ['GET', 'POST', 'DELETE'], authLevel: 'anonymous', route: 'mcp', handler: mcpHandler });
app.http('oauth-protected-resource', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: '.well-known/oauth-protected-resource',
  handler: protectedResourceHandler,
});
app.http('oauth-protected-resource-mcp', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: '.well-known/oauth-protected-resource/mcp',
  handler: protectedResourceHandler,
});
