// Proposal email: settings, signed unsubscribe tokens and the message builder. SDK-free.
// Nothing here logs; callers log operation names and status codes only.
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { EmailMessage } from '@azure/communication-email';
import { COMPANY_NAME, withCompanyLlc, type EmailDraft, type EmailPreview, type Lead } from '../../shared/outreach.js';
import { renderEmailHtml } from './emailHtml.js';

export interface EmailConfig {
  /** ACS sender address, e.g. a sender username on the verified domain. */
  mailFrom: string;
  /** Display name shown as the sender and in the footer. */
  senderName: string;
  /** Where replies go. */
  replyTo: string;
  /** Postal address printed in every footer. */
  postalAddress: string;
  /** HMAC key for unsubscribe tokens. */
  unsubscribeSecret: string;
  /** Public origin used to build the unsubscribe link, without a trailing slash. */
  siteOrigin: string;
}

export const DEFAULT_SITE_ORIGIN = 'https://kingdavidconsulting.com';
export const UNSUBSCRIBE_PATH = '/api/unsubscribe';
export { COMPANY_NAME };
export const SITE_LABEL = 'kingdavidconsulting.com';
export const COMPANY_LINE = `${COMPANY_NAME} · ${SITE_LABEL}`;

const REQUIRED = [
  'OUTREACH_MAIL_FROM',
  'OUTREACH_SENDER_NAME',
  'OUTREACH_REPLY_TO',
  'OUTREACH_POSTAL_ADDRESS',
  'UNSUBSCRIBE_SECRET',
] as const;

/** Outreach email settings, or null when any required setting is missing or blank. */
export function readEmailConfig(env: Record<string, string | undefined>): EmailConfig | null {
  const v = (k: string): string => (env[k] ?? '').trim();
  if (REQUIRED.some((k) => !v(k))) return null;
  const origin = v('SITE_ORIGIN').replace(/\/+$/, '') || DEFAULT_SITE_ORIGIN;
  return {
    mailFrom: v('OUTREACH_MAIL_FROM'),
    senderName: withCompanyLlc(v('OUTREACH_SENDER_NAME')),
    replyTo: v('OUTREACH_REPLY_TO'),
    postalAddress: v('OUTREACH_POSTAL_ADDRESS'),
    unsubscribeSecret: v('UNSUBSCRIBE_SECRET'),
    siteOrigin: origin,
  };
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const sign = (secret: string, leadId: string): string => createHmac('sha256', secret).update(`unsubscribe:${leadId}`).digest('base64url');

/** `<leadId>.<base64url HMAC-SHA256(secret, "unsubscribe:" + leadId)>` */
export function unsubscribeToken(secret: string, leadId: string): string {
  return `${leadId}.${sign(secret, leadId)}`;
}

/** The lead id when the token is well formed and signed with `secret`; otherwise null. Never throws. */
export function verifyUnsubscribeToken(secret: string, token: unknown): string | null {
  if (typeof token !== 'string' || !secret) return null;
  const dot = token.indexOf('.');
  if (dot <= 0) return null;
  const leadId = token.slice(0, dot);
  const mac = token.slice(dot + 1);
  if (!UUID_RE.test(leadId) || !/^[A-Za-z0-9_-]+$/.test(mac)) return null;
  const want = Buffer.from(sign(secret, leadId));
  const got = Buffer.from(mac);
  if (want.length !== got.length) return null;
  return timingSafeEqual(want, got) ? leadId : null;
}

export function unsubscribeUrl(config: EmailConfig, leadId: string): string {
  return `${config.siteOrigin}${UNSUBSCRIBE_PATH}?t=${encodeURIComponent(unsubscribeToken(config.unsubscribeSecret, leadId))}`;
}

/**
 * The person who signs: the sender display name without a trailing "at King David Consulting LLC"
 * (or "from", ",", "-", "|"), so the signature shows the person once and the company once.
 * '' when the display name is only the company.
 */
export function signerName(senderName: string): string {
  const person = senderName
    .replace(/\s*(?:\bat\b|\bfrom\b|[,|\u2013\u2014\u00b7@-])\s*King David Consulting(?:,? LLC)?\.?\s*$/i, '')
    .trim();
  return person === COMPANY_NAME || /^King David Consulting(?:,? LLC)?$/i.test(person) ? '' : person;
}

/** Split a message into blank-line-separated blocks, with a short last line ending in a comma as the sign-off. */
export function splitBody(body: string): { blocks: string[]; signOff: string } {
  const blocks = body
    .replace(/\r\n?/g, '\n')
    .split(/\n[ \t]*\n/)
    .map((b) => b.replace(/^\n+|\s+$/g, ''))
    .filter(Boolean);
  const last = blocks.at(-1) ?? '';
  const isSignOff = blocks.length > 1 && /^[^\n]{1,40},$/.test(last);
  return isSignOff ? { blocks: blocks.slice(0, -1), signOff: last.trim() } : { blocks, signOff: '' };
}

export interface BuiltEmail {
  preview: Omit<EmailPreview, 'recentlyEmailedOn'>;
  message: EmailMessage;
}

/** Build the exact message for one lead from a validated draft. The lead's email is the only recipient. */
export function buildProposalEmail({
  config,
  lead,
  draft,
}: {
  config: EmailConfig;
  lead: Pick<Lead, 'id' | 'email'>;
  draft: EmailDraft;
}): BuiltEmail {
  const unsubscribe = unsubscribeUrl(config, lead.id);
  // The company name always carries LLC, whatever was typed.
  const { blocks, signOff } = splitBody(withCompanyLlc(draft.body));
  const signer = signerName(config.senderName);
  const parts = [...blocks];
  if (draft.proposalUrl) parts.push(`Proposal: ${draft.proposalUrl}`);
  if (signOff) parts.push(signOff);
  // A company-name sender would otherwise appear twice in a row.
  const nameLines = signer ? [signer, COMPANY_LINE] : [COMPANY_LINE];
  parts.push([...nameLines, config.postalAddress].join('\n'));
  parts.push(`Unsubscribe: ${unsubscribe}`);
  const text = `${parts.join('\n\n')}\n`;
  const subject = withCompanyLlc(draft.subject.replace(/[\r\n]+/g, ' '));
  const html = renderEmailHtml({
    subject,
    blocks,
    signOff,
    proposalUrl: draft.proposalUrl,
    signerName: signer,
    companyName: COMPANY_NAME,
    siteLabel: SITE_LABEL,
    siteUrl: DEFAULT_SITE_ORIGIN,
    postalAddress: config.postalAddress,
    unsubscribeUrl: unsubscribe,
  });
  const message: EmailMessage = {
    senderAddress: config.mailFrom,
    recipients: { to: [{ address: lead.email }] },
    replyTo: [{ address: config.replyTo }],
    content: {
      subject,
      plainText: text,
      html,
    },
    headers: {
      'List-Unsubscribe': `<${unsubscribe}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    },
  };
  return {
    preview: {
      to: lead.email,
      from: `${config.senderName} <${config.mailFrom}>`,
      replyTo: config.replyTo,
      subject,
      text,
      html,
    },
    message,
  };
}
