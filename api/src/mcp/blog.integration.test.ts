// A claude.ai-style JSON-RPC session: draft a post, then publish it, through handleMcp with the real
// GitHub App and repo clients against a fake GitHub `fetch`. No network.
import { generateKeyPairSync } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createInstallationTokenProvider } from '../lib/github/app.js';
import { createRepoClient } from '../lib/github/repo.js';
import { createAuthStore, type AuthTableLike } from '../lib/oauth/store.js';
import { handleMcp, type McpDeps } from './server.js';

const RESOURCE = 'https://func-mcp.example.test/mcp';
const TOKEN = 'good-token-0123456789abcdefghijklmnopqrstuvwxyz';
const NOW = Date.parse('2026-12-13T12:00:00Z');
const OWNER = 'octo';
const REPO = 'site';
const SLUG = 'hello-from-claude';
const BRANCH = `blog/${SLUG}`;
const PATH = `blog/content/posts/${SLUG}.md`;
const BASE_SHA = 'base-sha';

const { privateKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  publicKeyEncoding: { type: 'spki', format: 'pem' },
});

interface Seen {
  method: string;
  url: URL;
  body: Record<string, unknown> | undefined;
}

function fakeGitHub() {
  const seen: Seen[] = [];
  const branches = new Map<string, string>([['master', BASE_SHA]]);
  const files = new Map<string, string>(); // `<branch>:<path>` -> base64
  let pr: Record<string, unknown> | undefined;
  const state = { check: { status: 'in_progress', conclusion: null as string | null } };
  const root = `/repos/${OWNER}/${REPO}`;
  const reply = (status: number, body?: unknown) => new Response(body === undefined ? null : JSON.stringify(body), { status });

  const fetch = vi.fn((input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = new URL(input as string);
    const method = init?.method ?? 'GET';
    const body = typeof init?.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : undefined;
    seen.push({ method, url, body });
    const route = `${method} ${url.pathname.replace(root, '')}`;

    if (/^POST \/app\/installations\/\d+\/access_tokens$/.test(route)) {
      return Promise.resolve(reply(201, { token: 'ghs_fake', expires_at: new Date(NOW + 3_600_000).toISOString() }));
    }
    if (route.startsWith('GET /git/ref/heads/')) {
      const sha = branches.get(route.slice('GET /git/ref/heads/'.length));
      return Promise.resolve(sha ? reply(200, { object: { sha } }) : reply(404, {}));
    }
    if (route === 'POST /git/refs') {
      branches.set(String(body?.ref).replace('refs/heads/', ''), String(body?.sha));
      return Promise.resolve(reply(201, {}));
    }
    if (route.startsWith('GET /contents/')) {
      const content = files.get(`${url.searchParams.get('ref') ?? ''}:${route.slice('GET /contents/'.length)}`);
      return Promise.resolve(content ? reply(200, { content, sha: 'blob-sha' }) : reply(404, {}));
    }
    if (route.startsWith('PUT /contents/')) {
      const branch = String(body?.branch);
      files.set(`${branch}:${route.slice('PUT /contents/'.length)}`, String(body?.content));
      branches.set(branch, 'head-sha');
      return Promise.resolve(reply(201, {}));
    }
    if (route === 'GET /pulls') return Promise.resolve(reply(200, pr ? [pr] : []));
    if (route === 'POST /pulls') {
      pr = {
        number: 7,
        html_url: 'https://github.com/octo/site/pull/7',
        head: { ref: body?.head, sha: 'head-sha', repo: { full_name: `${OWNER}/${REPO}` } },
        base: { ref: 'master', sha: BASE_SHA },
      };
      return Promise.resolve(reply(201, pr));
    }
    if (route === 'GET /pulls/7') return Promise.resolve(reply(200, pr));
    if (route === 'GET /git/trees/head-sha')
      return Promise.resolve(reply(200, { tree: [{ path: PATH, mode: '100644', type: 'blob' }], truncated: false }));
    if (route === 'GET /compare/master...head-sha') return Promise.resolve(reply(200, { files: [{ filename: PATH, status: 'added' }] }));
    if (route === 'GET /commits/head-sha/status') return Promise.resolve(reply(200, { state: 'pending', statuses: [] }));
    if (route === 'GET /commits/head-sha/check-runs') {
      return Promise.resolve(reply(200, { total_count: 1, check_runs: [{ name: 'verify', ...state.check }] }));
    }
    if (route === 'PUT /pulls/7/merge') {
      pr = undefined;
      return Promise.resolve(reply(200, { sha: 'merge-sha' }));
    }
    if (route === `DELETE /git/refs/heads/${BRANCH}`) {
      branches.delete(BRANCH);
      return Promise.resolve(reply(204));
    }
    return Promise.resolve(reply(500, { message: `unexpected ${route}` }));
  });
  return { fetch, seen, branches, state };
}

async function harness() {
  const rows = new Map<string, Record<string, unknown>>();
  const notFound = () => Object.assign(new Error('not found'), { statusCode: 404 });
  const table: AuthTableLike = {
    getEntity(pk, rk) {
      const e = rows.get(`${pk}|${rk}`);
      return e ? Promise.resolve({ ...e }) : Promise.reject(notFound());
    },
    upsertEntity(e) {
      rows.set(`${String(e.partitionKey)}|${String(e.rowKey)}`, { ...e });
      return Promise.resolve();
    },
    deleteEntity(pk, rk) {
      return rows.delete(`${pk}|${rk}`) ? Promise.resolve() : Promise.reject(notFound());
    },
  };
  const auth = createAuthStore(table);
  await auth.put('access', TOKEN, {
    userId: 'admin-1',
    clientId: 'kdc-0123456789abcdef0123456789abcdef',
    redirectUri: 'https://claude.ai/api/mcp/auth_callback',
    resource: RESOURCE,
    scope: 'leads',
    expiresAt: NOW + 60_000,
  });

  const github = fakeGitHub();
  const fetch = github.fetch as unknown as typeof globalThis.fetch;
  const token = createInstallationTokenProvider({ appId: '1', privateKey, installationId: '99', fetch, now: () => NOW });
  const repo = createRepoClient({ owner: OWNER, repo: REPO, base: 'master', token, fetch });
  const logs: unknown[][] = [];
  const deps: McpDeps = {
    resource: RESOURCE,
    resourceMetadataUrl: 'https://func-mcp.example.test/.well-known/oauth-protected-resource/mcp',
    getAuth: () => Promise.resolve(auth),
    getStore: () => Promise.reject(new Error('blog tools must not open the leads store')),
    getBlog: () => Promise.resolve({ repo, fetch }),
    now: () => NOW,
    log: (...a) => logs.push(a),
  };

  let id = 0;
  const rpc = async (method: string, params?: unknown) => {
    const res = await handleMcp(
      {
        method: 'POST',
        headers: { authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json' },
        text: JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }),
      },
      deps,
    );
    expect(res.status).toBe(200);
    return (res.jsonBody as { result: unknown }).result;
  };
  const tool = async (name: string, args: Record<string, unknown>) => {
    const r = (await rpc('tools/call', { name, arguments: args })) as { content: { text: string }[]; isError?: boolean };
    return { isError: r.isError === true, text: r.content[0]?.text ?? '' };
  };
  return { github, rpc, tool, logs };
}

const frontmatter = {
  title: 'Hello from Claude',
  description: 'A post drafted through the connector to prove the publishing flow works.',
  slug: SLUG,
  datePublished: '2026-12-13',
  relatedServices: ['/agent-kit'],
};
const body = 'This post was drafted from a chat session.';

beforeEach(() => {
  vi.stubGlobal('fetch', () => Promise.reject(new Error('no network in tests')));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('draft then publish over JSON-RPC', () => {
  it('lists 9 tools, rejects bad frontmatter without calling GitHub, then drafts and merges only when checks pass', async () => {
    const { github, rpc, tool, logs } = await harness();
    const calls = (from: number) => github.seen.slice(from).map((s) => `${s.method} ${s.url.pathname}`);
    const root = `/repos/${OWNER}/${REPO}`;

    const list = (await rpc('tools/list')) as { tools: { name: string }[] };
    expect(list.tools).toHaveLength(9);

    const invalid = await tool('draft_post', { frontmatter: { ...frontmatter, slug: 'Bad Slug' }, body });
    expect(invalid.isError).toBe(true);
    expect(invalid.text).toContain('slug');
    expect(github.fetch).not.toHaveBeenCalled();

    const drafted = await tool('draft_post', { frontmatter, body });
    expect(drafted.isError).toBe(false);
    expect(JSON.parse(drafted.text)).toMatchObject({ branch: BRANCH, prNumber: 7 });
    expect(calls(0)).toEqual([
      'POST /app/installations/99/access_tokens',
      `GET ${root}/git/ref/heads/${BRANCH}`,
      `GET ${root}/git/ref/heads/master`,
      `POST ${root}/git/refs`,
      `GET ${root}/contents/${PATH}`,
      `PUT ${root}/contents/${PATH}`,
      `GET ${root}/pulls`,
      `POST ${root}/pulls`,
    ]);
    const sent = (method: string, suffix: string) => github.seen.find((s) => s.method === method && s.url.pathname.endsWith(suffix))?.body;
    expect(sent('POST', '/git/refs')).toEqual({ ref: `refs/heads/${BRANCH}`, sha: BASE_SHA });
    const put = sent('PUT', PATH);
    expect(put).toMatchObject({ branch: BRANCH });
    const markdown = Buffer.from(String(put?.content), 'base64').toString('utf8');
    expect(markdown).toContain('title: "Hello from Claude"');
    expect(markdown).toContain(body);
    expect(sent('POST', '/pulls')).toMatchObject({ head: BRANCH, base: 'master', title: 'Blog: Hello from Claude' });

    let from = github.seen.length;
    const early = await tool('publish_post', { slug: SLUG });
    expect(early.isError).toBe(true);
    expect(early.text).toContain('verify (in_progress)');
    expect(calls(from).filter((c) => c.endsWith('/merge') || c.startsWith('DELETE'))).toEqual([]);
    expect(github.branches.has(BRANCH)).toBe(true);

    github.state.check = { status: 'completed', conclusion: 'success' };
    from = github.seen.length;
    const published = await tool('publish_post', { slug: SLUG });
    expect(published.isError).toBe(false);
    expect(JSON.parse(published.text)).toMatchObject({
      mergeSha: 'merge-sha',
      liveUrl: `https://tech.kingdavidconsulting.com/${SLUG}`,
    });
    const writes = github.seen.slice(from).filter((s) => s.method !== 'GET');
    expect(writes.map((s) => `${s.method} ${s.url.pathname}`)).toEqual([
      `PUT ${root}/pulls/7/merge`,
      `DELETE ${root}/git/refs/heads/${BRANCH}`,
    ]);
    expect(writes[0]?.body).toEqual({ sha: 'head-sha', merge_method: 'squash' });
    expect(github.branches.has(BRANCH)).toBe(false);

    for (const { url } of github.seen) {
      expect(url.origin).toBe('https://api.github.com');
      expect(url.pathname.startsWith(`${root}/`) || url.pathname.startsWith('/app/installations/')).toBe(true);
    }
    expect(logs).toEqual([]);
  });
});
