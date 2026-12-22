// Anonymous unsubscribe for proposal emails: GET shows a confirm page (link scanners change nothing),
// POST with a valid signed token marks the lead do_not_contact. Pages never show lead data, and
// a bad or unknown token gets the same page as a good one. Logs carry status codes only.
import type { OutreachStore } from './store.js';
import { verifyUnsubscribeToken, UNSUBSCRIBE_PATH } from './email.js';

export interface HtmlRes {
  status: number;
  headers: Record<string, string>;
  body: string;
}

export interface UnsubscribeRequest {
  method: string;
  /** Token from the `t` query parameter or the `t` form field; '' when absent. */
  token: string;
}

export interface UnsubscribeDeps {
  /** UNSUBSCRIBE_SECRET; '' or undefined means not configured. */
  secret: string | undefined;
  getStore: () => Promise<OutreachStore | null>;
  now: () => number;
  log: (...a: unknown[]) => void;
}

export const UNSUBSCRIBE_NOTE = 'Unsubscribed by recipient';

const HEADERS = {
  'Content-Type': 'text/html; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow',
} as const;

const escAttr = (v: string): string =>
  v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

function page(status: number, title: string, inner: string): HtmlRes {
  const body =
    '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<meta name="robots" content="noindex, nofollow">' +
    `<title>${title}</title>` +
    '<style>body{font-family:system-ui,sans-serif;max-width:32rem;margin:4rem auto;padding:0 1rem;line-height:1.5;color:#1a1a1a}' +
    'button{font:inherit;padding:.5rem 1rem;border-radius:.25rem;border:1px solid #1a1a1a;background:#1a1a1a;color:#fff;cursor:pointer}</style>' +
    `</head><body><h1>${title}</h1>${inner}</body></html>`;
  return { status, headers: { ...HEADERS }, body };
}

const confirmPage = (token: string): HtmlRes =>
  page(
    200,
    'Unsubscribe',
    '<p>Stop getting emails from King David Consulting LLC?</p>' +
      `<form method="post" action="${UNSUBSCRIBE_PATH}"><input type="hidden" name="t" value="${escAttr(token)}">` +
      '<button type="submit">Unsubscribe</button></form>',
  );

const donePage = (): HtmlRes => page(200, 'You are unsubscribed', '<p>You won’t get more emails from King David Consulting LLC.</p>');

const unavailablePage = (status: number): HtmlRes =>
  page(
    status,
    'Unsubscribe is not available right now',
    '<p>Please reply to the email and ask to be removed, and we will take you off the list.</p>',
  );

export async function handleUnsubscribe(req: UnsubscribeRequest, deps: UnsubscribeDeps): Promise<HtmlRes> {
  const method = String(req.method ?? '').toUpperCase();
  if (method !== 'GET' && method !== 'POST') {
    const r = page(405, 'Method not allowed', '');
    return { ...r, headers: { ...r.headers, Allow: 'GET, POST' } };
  }
  if (!deps.secret) {
    deps.log('unsubscribe: not configured');
    return unavailablePage(503);
  }
  if (method === 'GET') return confirmPage(req.token);

  const leadId = verifyUnsubscribeToken(deps.secret, req.token);
  if (!leadId) return donePage();
  try {
    const store = await deps.getStore();
    if (!store) {
      deps.log('unsubscribe: storage not configured');
      return unavailablePage(503);
    }
    const lead = await store.getLead(leadId);
    if (lead && lead.status !== 'do_not_contact') {
      const now = new Date(deps.now()).toISOString();
      await store.saveLead({ ...lead, status: 'do_not_contact', updatedAt: now });
      await store.addActivity(leadId, { kind: 'note', date: now.slice(0, 10), summary: UNSUBSCRIBE_NOTE }, now);
    }
    return donePage();
  } catch (err) {
    const e = err as { statusCode?: unknown; code?: unknown } | null;
    deps.log(
      'unsubscribe: storage error',
      typeof e?.statusCode === 'number' ? e.statusCode : typeof e?.code === 'string' ? e.code : 'unknown',
    );
    return unavailablePage(500);
  }
}
