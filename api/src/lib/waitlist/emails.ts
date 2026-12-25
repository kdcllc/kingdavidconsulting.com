// Waitlist message builders: the sign-up confirmation and the owner alert. SDK-free.
import type { EmailMessage } from '@azure/communication-email';
import {
  AGENT_STAGES,
  BUDGET_OPTIONS,
  HELP_OPTIONS,
  ORG_TYPES,
  REF_SOURCES,
  START_OPTIONS,
  TOOLS,
  WAITLIST_QUESTIONS,
  optionLabel,
  type WaitlistEntry,
} from '../../shared/waitlist.js';

export const CONFIRMATION_SUBJECT = 'You’re on the Agent Kit waitlist';
export const INSTALL_URL = 'https://github.com/kdcllc/skills';

const esc = (v: unknown): string =>
  String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const oneLine = (v: string): string => v.replace(/[\r\n]+/g, ' ');

export function confirmationMessage({
  from,
  replyTo,
  postalAddress,
  siteOrigin,
  entry,
}: {
  from: string;
  replyTo: string;
  postalAddress: string;
  siteOrigin: string;
  entry: WaitlistEntry;
}): EmailMessage {
  const privacyUrl = `${siteOrigin.replace(/\/+$/, '')}/privacy`;
  const greeting = 'Hello,';
  const thanks = 'Thank you for joining the Agent Kit waitlist. We review every entry within 2 business days.';
  const reply = 'Questions? Just reply to this email.';
  const plainText =
    `${greeting}\n\n${thanks}\n\nYou can install the free kit now: ${INSTALL_URL}\n\n${reply}\n\n` +
    `Privacy: ${privacyUrl}\nKing David Consulting LLC, ${postalAddress}\n`;
  const html =
    `<p>${esc(greeting)}</p><p>${esc(thanks)}</p>` +
    `<p>You can <a href="${esc(INSTALL_URL)}">install the free kit</a> now.</p><p>${esc(reply)}</p>` +
    `<p><a href="${esc(privacyUrl)}">Privacy</a><br>King David Consulting LLC, ${esc(postalAddress)}</p>`;
  return {
    senderAddress: from,
    recipients: { to: [{ address: entry.email }] },
    replyTo: [{ address: replyTo }],
    content: { subject: oneLine(CONFIRMATION_SUBJECT), plainText, html },
  };
}

export function ownerAlertMessage({
  from,
  to,
  entry,
  existed,
}: {
  from: string;
  to: string;
  entry: WaitlistEntry;
  existed: boolean;
}): EmailMessage {
  const orgType = optionLabel(ORG_TYPES, entry.orgType);
  const rows: [string, string][] = [
    ['Name', entry.name],
    ['Email', entry.email],
    ['Score', String(entry.score)],
    ['Tier', entry.tier],
    ['Tags', entry.tags.join(', ')],
    [WAITLIST_QUESTIONS.orgType, orgType],
    [WAITLIST_QUESTIONS.agentStage, optionLabel(AGENT_STAGES, entry.agentStage)],
    [WAITLIST_QUESTIONS.tools, entry.tools.map((t) => optionLabel(TOOLS, t)).join(', ')],
    [WAITLIST_QUESTIONS.help, optionLabel(HELP_OPTIONS, entry.help)],
    [WAITLIST_QUESTIONS.goal, entry.goal],
    [WAITLIST_QUESTIONS.start, optionLabel(START_OPTIONS, entry.start)],
    [WAITLIST_QUESTIONS.budget, optionLabel(BUDGET_OPTIONS, entry.budget)],
    ['ref', optionLabel(REF_SOURCES, entry.source.ref)],
    ['utm_source', entry.source.utmSource],
    ['utm_campaign', entry.source.utmCampaign],
    ['Submissions', String(entry.submissions)],
  ];
  const subject = `${existed ? 'Updated: ' : ''}[waitlist] ${entry.tier.toUpperCase()} ${entry.score} · ${orgType}: ${entry.name}`;
  return {
    senderAddress: from,
    recipients: { to: [{ address: to }] },
    replyTo: [{ address: entry.email }],
    content: {
      subject: oneLine(subject),
      plainText: rows.map(([k, v]) => `${k}: ${v}`).join('\n') + '\n',
      html: `<p>${rows.map(([k, v]) => `<strong>${esc(k)}:</strong> ${esc(v)}`).join('<br>')}</p>`,
    },
  };
}
