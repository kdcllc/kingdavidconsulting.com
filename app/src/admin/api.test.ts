// @vitest-environment jsdom
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { ApiError, LOGIN_URL, NotAuthorizedError, SignedOutError, ValidationError, createOutreachClient, fetchCurrentUser } from './api';
import { OUTREACH_ENDPOINTS } from './outreachContract';
import type { Lead, LeadInput } from './outreachContract';
import { createWaitlistClient } from './waitlistApi';
import { defined } from '../test/defined';

const res = (status: number, body?: unknown, extra: Partial<Response> = {}) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    type: 'basic',
    json: async () => {
      if (body === undefined) throw new SyntaxError('no body');
      return body;
    },
    ...extra,
  }) as unknown as Response;

const input: LeadInput = {
  organization: 'Org',
  type: 'business',
  contactName: '',
  email: '',
  website: '',
  country: '',
  status: 'new',
  notes: '',
  lastContactedAt: '',
  nextFollowUpAt: '',
  source: '',
};
const lead: Lead = { ...input, id: 'a/b', createdAt: 'c', updatedAt: 'u' };

const setup = (impl: (url: string, init?: RequestInit) => Promise<Response>) => {
  const fetch = vi.fn(impl);
  const navigate = vi.fn();
  return { fetch, navigate, client: createOutreachClient({ fetch, navigate }) };
};

beforeEach(() => window.sessionStorage.clear());

describe('sign-in redirect guard', () => {
  const clock = () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(1_000_000);
    onTestFinished(() => now.mockRestore());
    return now;
  };
  const signedOutError = async (request: Promise<unknown>) => {
    const err: unknown = await request.catch((e: unknown) => e);
    expect(err).toBeInstanceOf(SignedOutError);
    return err as SignedOutError;
  };

  it('navigates once per two minutes, shared by both admin clients', async () => {
    const now = clock();
    const navigate = vi.fn();
    const fetch = async () => res(401);
    const outreach = createOutreachClient({ fetch, navigate });
    const waitlist = createWaitlistClient({ fetch, navigate });
    expect(window.sessionStorage).toHaveLength(0);

    expect((await signedOutError(outreach.listLeads())).redirected).toBe(true);
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(window.sessionStorage).toHaveLength(1);

    now.mockReturnValue(1_000_000 + 119_999);
    expect((await signedOutError(waitlist.listEntries())).redirected).toBe(false);
    expect((await signedOutError(outreach.listLeads())).redirected).toBe(false);
    expect(navigate).toHaveBeenCalledTimes(1);

    now.mockReturnValue(1_000_000 + 120_000);
    expect((await signedOutError(waitlist.listEntries())).redirected).toBe(true);
    expect(navigate).toHaveBeenCalledTimes(2);
  });

  it('applies to a network TypeError', async () => {
    clock();
    const { client, navigate } = setup(async () => {
      throw new TypeError('Failed to fetch');
    });
    expect((await signedOutError(client.listLeads())).redirected).toBe(true);
    expect((await signedOutError(client.listLeads())).redirected).toBe(false);
    expect(navigate).toHaveBeenCalledTimes(1);
  });

  it('does not navigate when the redirect cannot be recorded', async () => {
    const getItem = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    onTestFinished(() => getItem.mockRestore());
    const { client, navigate } = setup(async () => res(401));
    expect((await signedOutError(client.listLeads())).redirected).toBe(false);
    expect(navigate).not.toHaveBeenCalled();
  });
});

describe('outreach client: signed out', () => {
  it('treats a 401 as signed out and navigates to Microsoft sign-in', async () => {
    const { client, navigate } = setup(async () => res(401, { error: 'unauthorized' }));
    await expect(client.listLeads()).rejects.toBeInstanceOf(SignedOutError);
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith('/.auth/login/aad?post_login_redirect_uri=/admin');
    expect(LOGIN_URL).toBe('/.auth/login/aad?post_login_redirect_uri=/admin');
  });

  it('treats an opaqueredirect response as signed out', async () => {
    const { client, navigate } = setup(async () => res(0, undefined, { type: 'opaqueredirect', ok: false }));
    await expect(client.createLead(input)).rejects.toBeInstanceOf(SignedOutError);
    expect(navigate).toHaveBeenCalledWith('/.auth/login/aad?post_login_redirect_uri=/admin');
  });

  it('treats a network TypeError as signed out', async () => {
    const { client, navigate } = setup(async () => {
      throw new TypeError('Failed to fetch');
    });
    await expect(client.importLeads([])).rejects.toBeInstanceOf(SignedOutError);
    expect(navigate).toHaveBeenCalledWith('/.auth/login/aad?post_login_redirect_uri=/admin');
  });

  it('rethrows other fetch failures without navigating', async () => {
    const { client, navigate } = setup(async () => {
      throw new DOMException('aborted', 'AbortError');
    });
    await expect(client.listLeads()).rejects.toThrow('aborted');
    expect(navigate).not.toHaveBeenCalled();
  });
});

describe('outreach client: errors', () => {
  it('throws NotAuthorizedError on 403 without navigating', async () => {
    const { client, navigate } = setup(async () => res(403, { error: 'forbidden' }));
    const err = await client.listLeads().catch((e: unknown) => e);
    expect(err).toBeInstanceOf(NotAuthorizedError);
    expect(err).not.toBeInstanceOf(SignedOutError);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('throws ValidationError with the field errors on 400', async () => {
    const { client } = setup(async () => res(400, { errors: { email: 'invalid', organization: 'required' } }));
    const err = await client.createLead(input).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ValidationError);
    expect((err as ValidationError).errors).toEqual({ email: 'invalid', organization: 'required' });
    expect((err as ValidationError).status).toBe(400);
  });

  it('throws ValidationError with no field errors for a malformed-body 400', async () => {
    const { client } = setup(async () => res(400, { error: 'invalid_json' }));
    const err = await client.createLead(input).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ValidationError);
    expect((err as ValidationError).errors).toEqual({});
  });

  it('throws ApiError with the status for other non-2xx responses', async () => {
    for (const status of [404, 415, 500]) {
      const { client } = setup(async () => res(status, { error: 'nope' }));
      const err = await client.updateLead('x', input).catch((e: unknown) => e);
      expect(err).toBeInstanceOf(ApiError);
      expect(err).not.toBeInstanceOf(ValidationError);
      expect((err as ApiError).status).toBe(status);
    }
  });
});

describe('outreach client: requests', () => {
  it('builds every call from OUTREACH_ENDPOINTS with same-origin credentials and manual redirects', async () => {
    const created = { activity: { id: 'act', leadId: 'a/b', kind: 'call', date: '2026-12-12', summary: '', createdAt: 'c' }, lead };
    const { client, fetch } = setup(async (url, init) => {
      if (init?.method === 'DELETE') return res(204);
      if (url === OUTREACH_ENDPOINTS.import) return res(200, { created: 1, skipped: 0, errors: [] });
      if (url.endsWith('/activities')) return init?.method === 'POST' ? res(201, created) : res(200, { activities: [] });
      if (init?.method === 'GET') return res(200, { leads: [lead] });
      return res(init?.method === 'POST' ? 201 : 200, { lead });
    });

    expect(await client.listLeads()).toEqual([lead]);
    expect(await client.createLead(input)).toEqual(lead);
    expect(await client.updateLead('a/b', input)).toEqual(lead);
    await expect(client.deleteLead('a/b')).resolves.toBeUndefined();
    expect(await client.listActivities('a/b')).toEqual([]);
    expect(await client.addActivity('a/b', { kind: 'call', date: '2026-12-12', summary: '' })).toEqual(created);
    expect(await client.importLeads([{ organization: 'X' }])).toEqual({ created: 1, skipped: 0, errors: [] });

    const calls = fetch.mock.calls.map(([url, init]) => [url, init?.method]);
    expect(calls).toEqual([
      ['/api/outreach/leads', 'GET'],
      ['/api/outreach/leads', 'POST'],
      ['/api/outreach/leads/a%2Fb', 'PUT'],
      ['/api/outreach/leads/a%2Fb', 'DELETE'],
      ['/api/outreach/leads/a%2Fb/activities', 'GET'],
      ['/api/outreach/leads/a%2Fb/activities', 'POST'],
      ['/api/outreach/import', 'POST'],
    ]);
    for (const [, init] of fetch.mock.calls) {
      expect(init?.credentials).toBe('same-origin');
      expect(init?.redirect).toBe('manual');
      const headers = init?.headers as Record<string, string>;
      if (init?.method === 'POST' || init?.method === 'PUT') {
        expect(headers['Content-Type']).toBe('application/json');
        expect(typeof init?.body).toBe('string');
      } else {
        expect(headers['Content-Type']).toBeUndefined();
        expect(init?.body).toBeUndefined();
      }
    }
    const importInit = defined(fetch.mock.calls[6])[1];
    expect(JSON.parse(importInit?.body as string)).toEqual({ leads: [{ organization: 'X' }] });
  });
});

describe('fetchCurrentUser', () => {
  it('returns the principal from /.auth/me, or null', async () => {
    const ok = vi.fn(async () =>
      res(200, { clientPrincipal: { userDetails: 'owner@example.com', userRoles: ['admin', 'authenticated'] } }),
    );
    expect(await fetchCurrentUser(ok)).toEqual({ userDetails: 'owner@example.com', userRoles: ['admin', 'authenticated'] });
    expect(ok).toHaveBeenCalledWith('/.auth/me', expect.objectContaining({ credentials: 'same-origin' }));
    expect(await fetchCurrentUser(async () => res(200, { clientPrincipal: null }))).toBeNull();
    expect(
      await fetchCurrentUser(async () => {
        throw new TypeError('x');
      }),
    ).toBeNull();
  });
});
