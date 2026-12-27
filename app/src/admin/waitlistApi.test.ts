// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, LOGIN_URL, NotAuthorizedError, SignedOutError, ValidationError, resetSignedOutState } from './api';
import { createWaitlistClient } from './waitlistApi';
import { defined } from '../test/defined';

const res = (status: number, body?: unknown, type = 'basic') =>
  ({ ok: status >= 200 && status < 300, status, type, json: async () => body }) as unknown as Response;

const setup = (response: Response) => {
  const fetch = vi.fn(async (url: string, init?: RequestInit) => {
    void url;
    void init;
    return response;
  });
  const navigate = vi.fn();
  return { fetch, navigate, client: createWaitlistClient({ fetch, navigate }) };
};

const request = (fetch: ReturnType<typeof setup>['fetch']) => {
  const [url, init] = defined(fetch.mock.calls[0]);
  return { url, method: init?.method, body: init?.body, redirect: init?.redirect };
};

beforeEach(() => {
  window.sessionStorage.clear();
  resetSignedOutState();
});

describe('createWaitlistClient', () => {
  it('deletes with DELETE, no body and an encoded id', async () => {
    const { fetch, client } = setup(res(200, { ok: true }));
    await expect(client.deleteWaitlistEntry('a/b')).resolves.toEqual({ ok: true });
    expect(request(fetch)).toEqual({ url: '/api/outreach/waitlist/a%2Fb', method: 'DELETE', body: undefined, redirect: 'manual' });
  });

  it.each([404, 503])('reports a %s delete as an ApiError with that status', async (status) => {
    const { client } = setup(res(status, { error: 'x' }));
    const err: unknown = await client.deleteWaitlistEntry('a').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).status).toBe(status);
  });

  it('reports a 403 delete as NotAuthorizedError', async () => {
    const { client } = setup(res(403));
    await expect(client.deleteWaitlistEntry('a')).rejects.toBeInstanceOf(NotAuthorizedError);
  });

  it('reports a network failure on delete as signed out', async () => {
    const navigate = vi.fn();
    const client = createWaitlistClient({ fetch: () => Promise.reject(new TypeError('Failed to fetch')), navigate });
    await expect(client.deleteWaitlistEntry('a')).rejects.toBeInstanceOf(SignedOutError);
    expect(navigate).toHaveBeenCalledWith(LOGIN_URL);
  });

  it('lists with GET and no body', async () => {
    const { fetch, client } = setup(res(200, { entries: [{ id: 'a' }] }));
    await expect(client.listEntries()).resolves.toEqual([{ id: 'a' }]);
    expect(request(fetch)).toEqual({ url: '/api/outreach/waitlist', method: 'GET', body: undefined, redirect: 'manual' });
  });

  it('updates with a PATCH JSON body and an encoded id', async () => {
    const { fetch, client } = setup(res(200, { entry: { id: 'a/b' } }));
    await expect(client.updateEntry('a/b', { status: 'closed', notes: 'n' })).resolves.toEqual({ id: 'a/b' });
    expect(request(fetch)).toMatchObject({
      url: '/api/outreach/waitlist/a%2Fb',
      method: 'PATCH',
      body: '{"status":"closed","notes":"n"}',
    });
  });

  it('promotes with POST and returns the result', async () => {
    const body = { entry: { id: 'a' }, leadId: 'l1', created: false };
    const { fetch, client } = setup(res(200, body));
    await expect(client.promoteEntry('a')).resolves.toEqual(body);
    expect(request(fetch)).toMatchObject({ url: '/api/outreach/waitlist/a/promote', method: 'POST' });
  });

  it.each([
    ['401', res(401)],
    ['the sign-in redirect', res(0, undefined, 'opaqueredirect')],
  ])('throws SignedOutError and goes to sign-in on %s', async (_name, response) => {
    const { client, navigate } = setup(response);
    await expect(client.listEntries()).rejects.toBeInstanceOf(SignedOutError);
    expect(navigate).toHaveBeenCalledWith(LOGIN_URL);
  });

  it('treats a network TypeError as signed out', async () => {
    const navigate = vi.fn();
    const client = createWaitlistClient({ fetch: () => Promise.reject(new TypeError('Failed to fetch')), navigate });
    await expect(client.listEntries()).rejects.toBeInstanceOf(SignedOutError);
    expect(navigate).toHaveBeenCalledWith(LOGIN_URL);
  });

  it('throws NotAuthorizedError on 403', async () => {
    const { client, navigate } = setup(res(403));
    await expect(client.listEntries()).rejects.toBeInstanceOf(NotAuthorizedError);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('surfaces 400 field errors', async () => {
    const { client } = setup(res(400, { errors: { notes: 'too_long' } }));
    const err: unknown = await client.updateEntry('a', { notes: 'x' }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ValidationError);
    expect((err as ValidationError).errors).toEqual({ notes: 'too_long' });
  });

  it('throws a generic ApiError on other failures', async () => {
    const { client } = setup(res(500, { error: 'storage' }));
    const err: unknown = await client.listEntries().catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).not.toBeInstanceOf(ValidationError);
    expect((err as ApiError).status).toBe(500);
  });
});
