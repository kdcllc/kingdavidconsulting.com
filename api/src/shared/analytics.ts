// Shared analytics contract: used by the page-view beacon (main site and blog), the hit and report API and the admin UI.
// No runtime dependency at all; no side effects, no environment access, no clock access except through parameters.

export const SITES = ['main', 'blog'] as const;
export type Site = (typeof SITES)[number];

export const SITE_HOSTS: Readonly<Record<Site, readonly string[]>> = {
  main: ['kingdavidconsulting.com', 'www.kingdavidconsulting.com'],
  blog: ['tech.kingdavidconsulting.com'],
};

/** The site served by `host` (any case, optional port), else null. */
export function siteForHost(host: string): Site | null {
  const name = host.toLowerCase().replace(/:\d*$/, '');
  return SITES.find((site) => SITE_HOSTS[site].includes(name)) ?? null;
}

/** Absolute, so the blog can post cross-origin. */
export const HIT_ENDPOINT = 'https://kingdavidconsulting.com/api/hit';
export const HIT_PATH = '/api/hit';

export const HIT_LIMITS = { path: 200, referrer: 300, utm: 100, bodyBytes: 2048 } as const;

/** One page view as sent by the beacon. */
export interface HitPayload {
  /** Path: starts with `/`, query and hash removed. */
  p: string;
  /** The full `document.referrer`. */
  r?: string;
  /** utm_source, utm_medium and utm_campaign. */
  us?: string;
  um?: string;
  uc?: string;
  /** Viewport width in CSS px, an integer from 0 to 10000. */
  w?: number;
}

const WIDTH_MAX = 10000;
const CONTROL = /\p{Cc}/u;

const isText = (v: unknown, max: number): v is string => typeof v === 'string' && v.length > 0 && v.length <= max && !CONTROL.test(v);

const isWidth = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= WIDTH_MAX;

/** Parse a beacon body. A bad `p` rejects the hit; a bad optional field is left out. Never throws. */
export function parseHitPayload(text: string): { ok: true; value: HitPayload } | { ok: false } {
  if (new TextEncoder().encode(text).length > HIT_LIMITS.bodyBytes) return { ok: false };
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false };
  }
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false };
  const { p, r, us, um, uc, w } = raw as Record<string, unknown>;
  if (!isText(p, HIT_LIMITS.path) || !p.startsWith('/') || p.includes('//') || p.includes('..')) return { ok: false };

  const value: HitPayload = { p: p.split(/[?#]/)[0] ?? p };
  if (isText(r, HIT_LIMITS.referrer)) value.r = r;
  if (isText(us, HIT_LIMITS.utm)) value.us = us;
  if (isText(um, HIT_LIMITS.utm)) value.um = um;
  if (isText(uc, HIT_LIMITS.utm)) value.uc = uc;
  if (isWidth(w)) value.w = w;
  return { ok: true, value };
}

export type Device = 'mobile' | 'tablet' | 'desktop' | 'unknown';

export function deviceForWidth(w?: number): Device {
  if (w === undefined) return 'unknown';
  if (w < 768) return 'mobile';
  return w < 1024 ? 'tablet' : 'desktop';
}

export const HITS_TABLE = 'Hits';
export const DAILY_TABLE = 'HitsDaily';
export const SALTS_TABLE = 'HitSalts';

/** One stored page view. The visitor's network address is never stored, only the daily hash. */
export interface HitEntity {
  /** `<site>-<yyyyMMdd>` (UTC). */
  partitionKey: string;
  rowKey: string;
  path: string;
  /** Lowercased referrer host; '' for none or same-site. */
  refHost: string;
  /** The utm values are '' when absent. */
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  /** ISO 3166-1 alpha-2, or ''. */
  country: string;
  /** device, browser and os are 'other' when unknown. */
  device: string;
  browser: string;
  os: string;
  /** 64-character hex hash. */
  visitor: string;
}

/** UTC `yyyyMMdd`. */
export function dayKey(epochMs: number): string {
  return new Date(epochMs).toISOString().slice(0, 10).replaceAll('-', '');
}

/** Under the SWA `/api/outreach/*` admin-role rule. */
export const REPORT_PATH = '/api/outreach/analytics/report';
export const REPORT_MAX_DAYS = 366;
export const REPORT_TOP_N = 50;
const REPORT_DEFAULT_DAYS = 30;
const DAY_MS = 86_400_000;

export interface ReportQuery {
  site: Site | 'all';
  /** `YYYY-MM-DD`, inclusive. */
  from: string;
  to: string;
}

export interface CountRow {
  key: string;
  views: number;
}

export interface AnalyticsReport {
  site: Site | 'all';
  from: string;
  to: string;
  /** `uniques` is the sum of the daily distinct visitors: daily uniques, not cross-day. */
  totals: { views: number; uniques: number };
  /** One entry per date in the range, including zero days. */
  days: { date: string; views: number; uniques: number }[];
  // Each CountRow list is sorted by views descending, then key ascending, and capped at REPORT_TOP_N.
  paths: CountRow[];
  referrers: CountRow[];
  countries: CountRow[];
  devices: CountRow[];
  browsers: CountRow[];
  os: CountRow[];
  utmSources: CountRow[];
}

/** Epoch ms of a real `YYYY-MM-DD` date, else NaN. */
function isoMs(iso: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return NaN;
  const ms = Date.parse(`${iso}T00:00:00Z`);
  return !Number.isNaN(ms) && new Date(ms).toISOString().startsWith(iso) ? ms : NaN;
}

const isReportSite = (v: string): v is ReportQuery['site'] => v === 'all' || (SITES as readonly string[]).includes(v);

/** Read a report query; `todayIso` (`YYYY-MM-DD`) is the default end date. */
export function parseReportQuery(q: URLSearchParams, todayIso: string): { ok: true; value: ReportQuery } | { ok: false; error: string } {
  const site = q.get('site') ?? 'all';
  if (!isReportSite(site)) return { ok: false, error: 'unknown site' };
  const to = q.get('to') ?? todayIso;
  const toMs = isoMs(to);
  if (Number.isNaN(toMs)) return { ok: false, error: 'invalid to date' };
  const from = q.get('from') ?? new Date(toMs - (REPORT_DEFAULT_DAYS - 1) * DAY_MS).toISOString().slice(0, 10);
  const fromMs = isoMs(from);
  if (Number.isNaN(fromMs)) return { ok: false, error: 'invalid from date' };
  if (fromMs > toMs) return { ok: false, error: 'from is after to' };
  if ((toMs - fromMs) / DAY_MS + 1 > REPORT_MAX_DAYS) return { ok: false, error: `range exceeds ${REPORT_MAX_DAYS} days` };
  return { ok: true, value: { site, from, to } };
}

/** The parts of the browser's Location the beacon reads; declared here because the api has no DOM types. */
interface Location {
  pathname: string;
  search: string;
  hostname: string;
}

/** Query params, reading `amp;x` (left by a literal `&amp;` separator) as `x` unless that key exists. */
function queryParams(search: string): URLSearchParams {
  const params = new URLSearchParams(search);
  for (const [key, value] of Array.from(params)) {
    const bare = key.slice('amp;'.length);
    if (key.startsWith('amp;') && !params.has(bare)) params.append(bare, value);
  }
  return params;
}

/**
 * Send one page view through `send`. Returns false without sending off the production hosts and on
 * the admin area; otherwise returns what `send` returns.
 */
export function sendPageView(opts: {
  endpoint: string;
  location: Pick<Location, 'pathname' | 'search' | 'hostname'>;
  referrer: string;
  width: number;
  send: (url: string, body: string) => boolean;
}): boolean {
  const { pathname, search, hostname } = opts.location;
  if (siteForHost(hostname) === null) return false;
  if (pathname === '/admin' || pathname.startsWith('/admin/')) return false;

  const params = queryParams(search);
  const payload: HitPayload = { p: pathname };
  if (opts.referrer) payload.r = opts.referrer;
  const source = params.get('utm_source');
  const medium = params.get('utm_medium');
  const campaign = params.get('utm_campaign');
  if (source) payload.us = source;
  if (medium) payload.um = medium;
  if (campaign) payload.uc = campaign;
  if (isWidth(opts.width)) payload.w = opts.width;
  return opts.send(opts.endpoint, JSON.stringify(payload));
}
