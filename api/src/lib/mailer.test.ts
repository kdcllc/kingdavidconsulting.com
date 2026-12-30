import { describe, expect, it, vi } from 'vitest';
import type { ContactAttribution } from '../shared/contract.js';
import { MailThrottledError, contactMessage, createMailer, formatAttribution, type EmailClientLike } from './mailer.js';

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

describe('formatAttribution', () => {
  it('joins the present parts and adds content and term in brackets', () => {
    const all = { source: 'nuget', medium: 'readme', campaign: 'cron', content: 'top', term: 'jobs' };
    expect(formatAttribution(all)).toBe('nuget / readme / cron (top, jobs)');
    expect(formatAttribution({ source: 'nuget', campaign: 'cron', term: 'jobs' })).toBe('nuget / cron (jobs)');
    expect(formatAttribution({ content: 'top' })).toBe('(top)');
  });
  it('is empty without utm values', () => {
    expect(formatAttribution()).toBe('');
    expect(formatAttribution({ referrer: 'https://github.com/kdcllc', landingPath: '/contact' })).toBe('');
  });
});

describe('contactMessage attribution', () => {
  const build = (attribution?: ContactAttribution) => {
    const m = contactMessage({ from: 'a@b.c', to: 'd@e.f', input: { ...input, ...(attribution && { attribution }) } });
    return { subject: m.content.subject, ...(m.content as { plainText: string; html: string }) };
  };

  it('adds escaped source, referrer and landing page lines, leaving the subject alone', () => {
    const a = { source: 'nuget', medium: 'readme', referrer: 'https://x.test/<a>&', landingPath: '/contact/"<b>' };
    const m = build(a);
    expect(m.plainText).toContain('Source: nuget / readme\nReferrer: https://x.test/<a>&\nLanding page: /contact/"<b>\n');
    expect(m.html).toContain('<strong>Source:</strong> nuget / readme<br>');
    expect(m.html).toContain('<strong>Referrer:</strong> https://x.test/&lt;a&gt;&amp;<br>');
    expect(m.html).toContain('<strong>Landing page:</strong> /contact/&quot;&lt;b&gt;');
    expect(m.html).not.toContain('<b>');
    expect(m.subject).toBe(build().subject);
  });

  it('escapes the source line', () => {
    expect(build({ source: '<i>' }).html).toContain('<strong>Source:</strong> &lt;i&gt;</p>');
  });

  it('writes only the present lines', () => {
    const m = build({ landingPath: '/contact' });
    expect(m.plainText).toContain('Landing page: /contact\n');
    for (const body of [m.plainText, m.html]) expect(body).not.toMatch(/Source:|Referrer:/);
  });

  it('writes no attribution lines without attribution', () => {
    const m = build();
    for (const body of [m.plainText, m.html]) expect(body).not.toMatch(/Source:|Referrer:|Landing page:/);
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
