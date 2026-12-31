// GitHub App authentication: a short-lived RS256 App JWT, exchanged for a cached installation token.
// Never logs; errors carry only the HTTP status.
import { sign } from 'node:crypto';

export const GITHUB_API = 'https://api.github.com';
export const GITHUB_HEADERS = {
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
  'User-Agent': 'kdc-blog-connector',
} as const;

const REFRESH_MARGIN_MS = 5 * 60_000;

const b64url = (value: unknown): string => Buffer.from(JSON.stringify(value)).toString('base64url');

export function createAppJwt(appId: string, privateKeyPem: string, nowSec: number): string {
  const data = `${b64url({ alg: 'RS256', typ: 'JWT' })}.${b64url({ iat: nowSec - 60, exp: nowSec + 540, iss: appId })}`;
  return `${data}.${sign('RSA-SHA256', Buffer.from(data), privateKeyPem).toString('base64url')}`;
}

export function createInstallationTokenProvider(options: {
  appId: string;
  privateKey: string;
  installationId: string;
  fetch: typeof fetch;
  now: () => number;
}): () => Promise<string> {
  let cached: { token: string; expiresAt: number } | undefined;
  let pending: Promise<string> | undefined;

  const refresh = async (): Promise<string> => {
    const jwt = createAppJwt(options.appId, options.privateKey, Math.floor(options.now() / 1000));
    const res = await options.fetch(`${GITHUB_API}/app/installations/${encodeURIComponent(options.installationId)}/access_tokens`, {
      method: 'POST',
      headers: { ...GITHUB_HEADERS, Authorization: `Bearer ${jwt}` },
    });
    if (!res.ok) throw Object.assign(new Error(`GitHub token request failed: ${res.status}`), { statusCode: res.status });
    const body = (await res.json()) as { token: string; expires_at: string };
    cached = { token: body.token, expiresAt: Date.parse(body.expires_at) };
    return body.token;
  };

  return () => {
    if (cached && cached.expiresAt - options.now() >= REFRESH_MARGIN_MS) return Promise.resolve(cached.token);
    pending ??= refresh().finally(() => {
      pending = undefined;
    });
    return pending;
  };
}
