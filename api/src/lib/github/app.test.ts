// GitHub App auth with a throwaway key pair and a mocked fetch (no network).
import { generateKeyPairSync, verify } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { createAppJwt, createInstallationTokenProvider } from './app.js';

const { privateKey, publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});
const decode = (part: string): unknown => JSON.parse(Buffer.from(part, 'base64url').toString());

describe('createAppJwt', () => {
  it('is an RS256 JWT that verifies and carries iat, exp and iss', () => {
    const [header = '', claims = '', signature = ''] = createAppJwt('123', privateKey, 1000).split('.');
    expect(decode(header)).toEqual({ alg: 'RS256', typ: 'JWT' });
    expect(decode(claims)).toEqual({ iat: 940, exp: 1540, iss: '123' });
    expect(verify('RSA-SHA256', Buffer.from(`${header}.${claims}`), publicKey, Buffer.from(signature, 'base64url'))).toBe(true);
  });
});

describe('createInstallationTokenProvider', () => {
  const HOUR = 3_600_000;

  function setup() {
    const clock = { now: 0 };
    let n = 0;
    const fetchMock = vi.fn((_url: string, _init?: RequestInit) =>
      Promise.resolve(Response.json({ token: `t${++n}`, expires_at: new Date(clock.now + HOUR).toISOString() })),
    );
    const token = createInstallationTokenProvider({
      appId: '1',
      privateKey,
      installationId: '42',
      fetch: fetchMock as unknown as typeof fetch,
      now: () => clock.now,
    });
    return { clock, fetchMock, token };
  }

  it('posts to the installation with the GitHub headers', async () => {
    const { fetchMock, token } = setup();
    expect(await token()).toBe('t1');
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('https://api.github.com/app/installations/42/access_tokens');
    expect(init?.method).toBe('POST');
    expect(init?.headers).toMatchObject({
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'kdc-blog-connector',
    });
    expect((init?.headers as Record<string, string>).Authorization).toMatch(/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/);
  });

  it('caches the token until fewer than 5 minutes remain, then refreshes', async () => {
    const { clock, fetchMock, token } = setup();
    expect(await Promise.all([token(), token()])).toEqual(['t1', 't1']);
    clock.now = HOUR - 5 * 60_000;
    expect(await token()).toBe('t1');
    clock.now += 1;
    expect(await token()).toBe('t2');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('fails with only the status, and tries again next time', async () => {
    const { fetchMock, token } = setup();
    fetchMock.mockResolvedValueOnce(new Response('secret detail', { status: 401 }));
    await expect(token()).rejects.toMatchObject({ statusCode: 401, message: 'GitHub token request failed: 401' });
    expect(await token()).toBe('t1');
  });
});
