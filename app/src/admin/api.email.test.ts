import { describe, expect, it, vi } from 'vitest';
import { ApiError, RecentlyEmailedError, createOutreachClient } from './api';
import { OUTREACH_ENDPOINTS } from './outreachContract';
import type { EmailPreview } from './outreachContract';
import { defined } from '../test/defined';

const res = (status: number, body?: unknown) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    type: 'basic',
    json: async () => body,
  }) as unknown as Response;

const setup = (impl: (url: string, init?: RequestInit) => Promise<Response>) => {
  const fetch = vi.fn(impl);
  const navigate = vi.fn();
  return { fetch, navigate, client: createOutreachClient({ fetch, navigate }) };
};

const draft = { subject: 'Hello', body: 'Body', proposalUrl: '' };
const preview: EmailPreview = {
  to: 'dana@example.org',
  from: 'Sender <sender@example.test>',
  replyTo: 'replies@example.test',
  subject: 'Hello',
  text: 'Body\n',
  html: '<p>Body</p>',
  recentlyEmailedOn: '',
};

describe('outreach client: proposal email', () => {
  it('previewEmail posts the draft to the preview endpoint and returns the preview', async () => {
    const { client, fetch } = setup(async () => res(200, { preview }));
    await expect(client.previewEmail('a/b', draft)).resolves.toEqual(preview);
    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, init] = defined(fetch.mock.calls[0]);
    expect(url).toBe(OUTREACH_ENDPOINTS.emailPreview('a/b'));
    expect(url).toBe('/api/outreach/leads/a%2Fb/email/preview');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual(draft);
  });

  it('sendEmail posts to the send endpoint and adds confirmRecent only when true', async () => {
    const sent = { activity: { id: 'a1' }, lead: { id: 'l1' } };
    const { client, fetch } = setup(async () => res(201, sent));
    await expect(client.sendEmail('l1', { ...draft, confirmRecent: false })).resolves.toEqual(sent);
    await client.sendEmail('l1', { ...draft, confirmRecent: true });
    const [url, init] = defined(fetch.mock.calls[0]);
    expect(url).toBe(OUTREACH_ENDPOINTS.email('l1'));
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual(draft);
    expect(JSON.parse(String(defined(fetch.mock.calls[1])[1]?.body))).toEqual({ ...draft, confirmRecent: true });
  });

  it('throws RecentlyEmailedError with the date on 409 recently_emailed', async () => {
    const { client } = setup(async () => res(409, { error: 'recently_emailed', lastEmailedOn: '2026-12-08' }));
    const err = await client.sendEmail('l1', draft).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(RecentlyEmailedError);
    expect(err).toMatchObject({ status: 409, lastEmailedOn: '2026-12-08' });
  });

  it('throws ApiError carrying the error code for 422, 429, 502 and 503', async () => {
    for (const [status, code] of [
      [422, 'do_not_contact'],
      [429, 'busy'],
      [502, 'send_failed'],
      [503, 'email_not_configured'],
    ] as const) {
      const { client } = setup(async () => res(status, { error: code }));
      const err = await client.sendEmail('l1', draft).catch((e: unknown) => e);
      expect(err).toBeInstanceOf(ApiError);
      expect(err).not.toBeInstanceOf(RecentlyEmailedError);
      expect(err).toMatchObject({ status, message: code });
    }
  });
});
