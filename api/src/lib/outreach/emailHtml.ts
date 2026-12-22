// HTML part of a proposal email. Tables and inline styles only: Outlook ignores white-space,
// max-width on divs and most CSS, so the layout must not depend on them. No images or tracking.

const COLORS = {
  page: '#f6f1e6',
  card: '#ffffff',
  border: '#e8dfcc',
  brand: '#3c2f2a',
  accent: '#c7a66a',
  text: '#2a2521',
  muted: '#5f5a56',
  link: '#6b4e16',
} as const;
const FONT = "font-family:'Segoe UI',-apple-system,BlinkMacSystemFont,Roboto,Helvetica,Arial,sans-serif";
const BODY_TEXT = `${FONT};font-size:16px;line-height:26px;color:${COLORS.text}`;

export const esc = (v: string): string =>
  v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const link = (href: string, label: string, color: string = COLORS.link): string =>
  `<a href="${esc(href)}" target="_blank" rel="noopener" style="color:${color};text-decoration:underline">${esc(label)}</a>`;

/** Escape one line and link its https:// URLs; punctuation that ends a sentence stays outside the link. */
function inline(line: string): string {
  return line
    .split(/(https:\/\/[^\s<>"']+)/)
    .map((part, i) => {
      if (i % 2 === 0) return esc(part);
      const url = part.replace(/[.,;:!?)\]]+$/, '');
      return link(url, url) + esc(part.slice(url.length));
    })
    .join('');
}

const BULLET = /^\s*[-*•]\s+/;

/** One blank-line-separated block: a bullet list when every line is a bullet, otherwise a paragraph. */
function block(text: string): string {
  const lines = text.split('\n');
  if (lines.every((l) => BULLET.test(l))) {
    const items = lines.map((l) => `<li style="margin:0 0 6px">${inline(l.replace(BULLET, ''))}</li>`).join('');
    return `<ul style="margin:0 0 18px;padding:0 0 0 22px;${BODY_TEXT}">${items}</ul>`;
  }
  return `<p style="margin:0 0 18px;${BODY_TEXT}">${lines.map(inline).join('<br>')}</p>`;
}

const button = (href: string, label: string): string =>
  `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:6px 0 24px"><tr>` +
  `<td bgcolor="${COLORS.brand}" style="background-color:${COLORS.brand};border-radius:6px;padding:12px 24px">` +
  `<a href="${esc(href)}" target="_blank" rel="noopener" style="${FONT};font-size:16px;line-height:20px;font-weight:600;color:#ffffff;text-decoration:none">${esc(label)}</a>` +
  `</td></tr></table>`;

export interface EmailHtmlInput {
  subject: string;
  /** Message blocks before the sign-off. */
  blocks: string[];
  /** Closing line such as "Best regards,"; '' when the message has none. */
  signOff: string;
  proposalUrl: string;
  /** The person who signs, or '' when the sender is only the company. */
  signerName: string;
  companyName: string;
  siteLabel: string;
  siteUrl: string;
  postalAddress: string;
  unsubscribeUrl: string;
}

export function renderEmailHtml(e: EmailHtmlInput): string {
  // Inbox snippet: the first block after the greeting, so the wordmark is not what shows there.
  const snippet = (e.blocks[1] ?? e.blocks[0] ?? '').replace(/\s+/g, ' ').slice(0, 140);
  const signature =
    `<p style="margin:0;${BODY_TEXT}">` +
    (e.signOff ? `${esc(e.signOff)}<br>` : '') +
    (e.signerName
      ? `<strong style="color:${COLORS.brand}">${esc(e.signerName)}</strong><br>${esc(e.companyName)}<br>`
      : `<strong style="color:${COLORS.brand}">${esc(e.companyName)}</strong><br>`) +
    `${link(e.siteUrl, e.siteLabel)}</p>`;
  const small = `margin:0;${FONT};font-size:13px;line-height:20px;color:${COLORS.muted}`;
  return [
    '<!doctype html>',
    '<html lang="en"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<meta name="color-scheme" content="light dark">',
    `<title>${esc(e.subject)}</title></head>`,
    `<body style="margin:0;padding:0;background-color:${COLORS.page}">`,
    `<div style="display:none;max-height:0;overflow:hidden;mso-hide:all">${esc(snippet)}</div>`,
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${COLORS.page}" style="background-color:${COLORS.page}"><tr><td align="center" style="padding:24px 12px">`,
    '<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->',
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${COLORS.card}" style="width:100%;max-width:600px;background-color:${COLORS.card};border:1px solid ${COLORS.border};border-top:4px solid ${COLORS.accent}">`,
    `<tr><td align="left" style="padding:24px 32px 0;${FONT};font-size:18px;line-height:24px;font-weight:700;color:${COLORS.brand}">${esc(e.companyName)}</td></tr>`,
    '<tr><td align="left" style="padding:22px 32px 30px">',
    ...e.blocks.map(block),
    e.proposalUrl ? button(e.proposalUrl, 'View the proposal') : '',
    signature,
    '</td></tr>',
    `<tr><td align="left" style="padding:16px 32px 20px;border-top:1px solid ${COLORS.border}">`,
    `<p style="${small}">${esc(e.companyName)} · ${esc(e.postalAddress)}</p>`,
    `<p style="${small}">Don’t want these emails? ${link(e.unsubscribeUrl, 'Unsubscribe', COLORS.muted)}</p>`,
    '</td></tr></table>',
    '<!--[if mso]></td></tr></table><![endif]-->',
    '</td></tr></table></body></html>',
  ]
    .filter(Boolean)
    .join('\n');
}
