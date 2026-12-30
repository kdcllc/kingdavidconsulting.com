// Message builder and ACS mailer wrapper. Depends only on an EmailClient-shaped `beginSend`.
import type { EmailClient, EmailMessage } from '@azure/communication-email';
import { TOPICS, type ContactAttribution, type ContactInput } from '../shared/contract.js';

export class MailThrottledError extends Error {
  constructor(cause?: unknown) {
    super('mail send throttled');
    this.name = 'MailThrottledError';
    this.cause = cause;
  }
}

const esc = (v: unknown): string =>
  String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** `source / medium / campaign (content, term)` from the present utm values; '' when there are none. */
export function formatAttribution(a?: ContactAttribution): string {
  const main = [a?.source, a?.medium, a?.campaign].filter(Boolean).join(' / ');
  const extra = [a?.content, a?.term].filter(Boolean).join(', ');
  return [main, extra && `(${extra})`].filter(Boolean).join(' ');
}

/** Label/value pairs for the present attribution values. */
function attributionLines(a?: ContactAttribution): [string, string][] {
  const lines: [string, string | undefined][] = [
    ['Source', formatAttribution(a)],
    ['Referrer', a?.referrer],
    ['Landing page', a?.landingPath],
  ];
  return lines.filter((l): l is [string, string] => Boolean(l[1]));
}

export function contactMessage({ from, to, input }: { from: string; to: string; input: ContactInput }): EmailMessage {
  const topic = TOPICS.find((t) => t.id === input.topic)?.label ?? String(input.topic);
  const companyText = input.company ? `Company: ${input.company}\n` : '';
  const attribution = attributionLines(input.attribution);
  const attributionText = attribution.map(([label, value]) => `${label}: ${value}\n`).join('');
  const plainText = `Name: ${input.name}\nEmail: ${input.email}\n${companyText}Topic: ${topic}\n${attributionText}\n${input.message}\n`;
  const companyHtml = input.company ? `<strong>Company:</strong> ${esc(input.company)}<br>` : '';
  const html =
    `<p><strong>Name:</strong> ${esc(input.name)}<br>` +
    `<strong>Email:</strong> ${esc(input.email)}<br>` +
    companyHtml +
    `<strong>Topic:</strong> ${esc(topic)}` +
    attribution.map(([label, value]) => `<br><strong>${label}:</strong> ${esc(value)}`).join('') +
    `</p>` +
    `<p style="white-space:pre-wrap">${esc(input.message)}</p>`;
  return {
    senderAddress: from,
    recipients: { to: [{ address: to }] },
    replyTo: [{ address: input.email }],
    content: {
      subject: `[kingdavidconsulting.com] ${topic}: ${input.name}`.replace(/[\r\n]+/g, ' '),
      plainText,
      html,
    },
  };
}

interface SendOptions {
  abortSignal: AbortSignal;
  onResponse: (res: { status: number; request?: { method?: string } }) => void;
}

export interface EmailClientLike {
  beginSend(message: EmailMessage, options: SendOptions & Parameters<EmailClient['beginSend']>[1]): Promise<unknown>;
}

export interface Mailer {
  send(message: EmailMessage): Promise<void>;
}

const isThrottle = (e: unknown): boolean => {
  const x = e as { statusCode?: number; code?: unknown } | null | undefined;
  return x?.statusCode === 429 || /throttl|toomanyrequests|too_many_requests/i.test(typeof x?.code === 'string' ? x.code : '');
};

export function createMailer({ client, log }: { client: EmailClientLike; log?: (...a: unknown[]) => void }): Mailer {
  return {
    async send(message) {
      const controller = new AbortController();
      let accepted = false;
      const onResponse: SendOptions['onResponse'] = (res) => {
        // The initial POST was accepted (202): stop the SDK before its status poll hits the network.
        if (res?.request?.method === 'POST' && res.status >= 200 && res.status < 300) {
          accepted = true;
          controller.abort();
        }
      };
      try {
        await client.beginSend(message, { abortSignal: controller.signal, onResponse });
      } catch (err) {
        if (accepted) return;
        if (isThrottle(err)) {
          log?.('mail send throttled');
          throw new MailThrottledError(err);
        }
        throw err;
      }
    },
  };
}
