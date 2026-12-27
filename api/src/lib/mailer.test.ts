import { describe, expect, it, vi } from 'vitest';
import { MailThrottledError, contactMessage, createMailer, type EmailClientLike } from './mailer.js';

type SendOptions = Parameters<EmailClientLike['beginSend']>[1];

const input = {
  name: '<script>alert(1)</script>\r\nBcc: x@y.z',
  email: 'visitor@example.com',
  company: 'Acme & "Co"',
  topic: 'copilot' as const,
  message: "<script>x</script> it's",
};

describe('contactMessage', () => {
  const m = contactMessage({ from: 'from@x.com', to: 'to@x.com', input });
  it('sets sender, recipient, reply-to', () => {
    expect(m.senderAddress).toBe('from@x.com');
    expect(m.recipients.to).toEqual([{ address: 'to@x.com' }]);
    expect(m.replyTo?.[0]?.address).toBe('visitor@example.com');
  });
  it('strips CRLF from the subject and uses the topic label', () => {
    expect(m.content.subject).not.toMatch(/[\r\n]/);
    expect(m.content.subject.startsWith('[kingdavidconsulting.com] Microsoft Copilot consulting: ')).toBe(true);
  });
  it('escapes html and includes all fields', () => {
    const html = (m.content as { html: string }).html;
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('Acme &amp; &quot;Co&quot;');
    expect(html).toContain('it&#39;s');
    const text = (m.content as { plainText: string }).plainText;
    expect(text).toContain('Company: Acme & "Co"');
    expect(text).toContain('visitor@example.com');
    expect(text).toContain('Microsoft Copilot consulting');
  });
  it('omits company when absent', () => {
    const { company: _c, ...rest } = input;
    const n = contactMessage({ from: 'a@b.c', to: 'd@e.f', input: rest });
    expect((n.content as { html: string }).html).not.toContain('Company');
    expect((n.content as { plainText: string }).plainText).not.toContain('Company');
  });
});

describe('createMailer', () => {
  const msg = contactMessage({ from: 'a@b.c', to: 'd@e.f', input });
  it('aborts the poll after the initial POST is accepted and swallows the abort error', async () => {
    let signal: AbortSignal | undefined;
    const client = {
      beginSend: vi.fn((_m: unknown, o: SendOptions) => {
        signal = o.abortSignal;
        o.onResponse({ status: 202, request: { method: 'POST' } });
        return Promise.reject(new Error('aborted'));
      }),
    };
    await expect(createMailer({ client }).send(msg)).resolves.toBeUndefined();
    expect(signal?.aborted).toBe(true);
  });
  it('does not treat a GET response as accepted', async () => {
    const client = {
      beginSend: (_m: unknown, o: SendOptions) => {
        o.onResponse({ status: 200, request: { method: 'GET' } });
        return Promise.reject(new Error('boom'));
      },
    };
    await expect(createMailer({ client }).send(msg)).rejects.toThrow('boom');
  });
  it('raises MailThrottledError for 429 and throttle codes', async () => {
    const log = vi.fn();
    for (const e of [{ statusCode: 429 }, { code: 'TooManyRequests' }, { code: 'Throttled' }]) {
      const client = {
        beginSend: () => {
          return Promise.reject(Object.assign(new Error('x'), e));
        },
      };
      await expect(createMailer({ client, log }).send(msg)).rejects.toBeInstanceOf(MailThrottledError);
    }
    expect(log).toHaveBeenCalledWith('mail send throttled');
  });
  it('rethrows other errors', async () => {
    const client = {
      beginSend: () => {
        return Promise.reject(Object.assign(new Error('x'), { statusCode: 500 }));
      },
    };
    await expect(createMailer({ client }).send(msg)).rejects.toMatchObject({ statusCode: 500 });
  });
});
