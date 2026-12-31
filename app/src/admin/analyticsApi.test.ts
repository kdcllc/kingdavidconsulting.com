// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, NotAuthorizedError, SignedOutError, ValidationError, resetSignedOutState } from './api';
import { createAnalyticsClient } from './analyticsApi';
import { defined } from '../test/defined';

const res = (status: number, body?: unknown, type = 'basic') =>
  ({ ok: status >= 200 && status < 300, status, type, json: async () => body }) as unknown as Response;

const setup = (response: Response) => {
  const fetch = vi.fn(async (url: string, init?: RequestInit) => {
    void url;
    void init;
    return response;
  });
  return { fetch, client: createAnalyticsClient({ fetch }) };
};

const failure = (response: Response): Promise<unknown> =>
  setup(response)
    .client.report({})
    .catch((e: unknown) => e);

beforeEach(() => {
  window.sessionStorage.clear();
  resetSignedOutState();
  // A recent redirect is on record, so a signed-out result does not try to navigate jsdom.
  window.sessionStorage.setItem('kdc.admin.loginRedirectAt', String(Date.now()));
});

describe('createAnalyticsClient', () => {
  it.each([
    [{ site: 'blog', from: '2026-12-01', to: '2026-12-07' } as const, '?site=blog&from=2026-12-01&to=2026-12-07'],
    [{ site: 'all' } as const, '?site=all'],
    [{ to: '2026-12-07' }, '?to=2026-12-07'],
    [{}, ''],
  ])('builds the query for %o', async (q, query) => {
    const { fetch, client } = setup(res(200, { site: 'all' }));
    await expect(client.report(q)).resolves.toEqual({ site: 'all' });
    const [url, init] = defined(fetch.mock.calls[0]);
    expect(url).toBe(`/api/outreach/analytics/report${query}`);
    expect(init).toMatchObject({ method: 'GET', credentials: 'same-origin' });
  });

  it.each([
    ['401', res(401)],
    ['the sign-in redirect', res(0, undefined, 'opaqueredirect')],
  ])('throws SignedOutError on %s', async (_name, response) => {
    expect(await failure(response)).toBeInstanceOf(SignedOutError);
  });

  it('throws NotAuthorizedError on 403', async () => {
    expect(await failure(res(403))).toBeInstanceOf(NotAuthorizedError);
  });

  it('throws ValidationError with the server error string on 400', async () => {
    const err = await failure(res(400, { error: 'from is after to' }));
    expect(err).toBeInstanceOf(ValidationError);
    expect((err as ValidationError).message).toBe('from is after to');
  });

  it.each([404, 500])('throws a generic ApiError on %s', async (status) => {
    const err = await failure(res(status, { error: 'x' }));
    expect(err).toBeInstanceOf(ApiError);
    expect(err).not.toBeInstanceOf(ValidationError);
    expect((err as ApiError).status).toBe(status);
  });

  it('throws an ApiError when a success response is not an object', async () => {
    expect(await failure(res(200, 'nope'))).toBeInstanceOf(ApiError);
  });
});
