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

/** First day (`YYYY-MM-DD`) on which referrals between our two sites were recorded. */
export const CROSS_SITE_REFERRERS_SINCE = '2027-01-01';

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
  /** The `ref`, else `source`, query parameter of the link: the referral when there is no referrer. */
  rf?: string;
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
  const { p, r, us, um, uc, rf, w } = raw as Record<string, unknown>;
  if (!isText(p, HIT_LIMITS.path) || !p.startsWith('/') || p.includes('//') || p.includes('..')) return { ok: false };

  const value: HitPayload = { p: p.split(/[?#]/)[0] ?? p };
  if (isText(r, HIT_LIMITS.referrer)) value.r = r;
  if (isText(us, HIT_LIMITS.utm)) value.us = us;
  if (isText(um, HIT_LIMITS.utm)) value.um = um;
  if (isText(uc, HIT_LIMITS.utm)) value.uc = uc;
  // An over-long link value is cut, not dropped.
  const ref = typeof rf === 'string' ? rf.slice(0, HIT_LIMITS.utm) : rf;
  if (isText(ref, HIT_LIMITS.utm)) value.rf = ref;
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
  /** Lowercased referrer host; without a referrer, the link's `ref`/`source` value. '' for none or same-site. */
  refHost: string;
  /** The utm values are '' when absent. */
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  /** ISO 3166-1 alpha-2, or ''. */
  country: string;
  /** Region and city names, '' when unknown. */
  region: string;
  city: string;
  /**
   * Coordinates of the city's centroid rounded to 2 decimals, not the visitor's position.
   * Absent when unknown and on rows written before they were recorded.
   */
  lat?: number;
  lon?: number;
  /** When unknown, device is 'unknown' and browser and os are 'other'. */
  device: string;
  browser: string;
  os: string;
  /** 64-character hex hash. */
  visitor: string;
}

/** Location looked up for one hit. */
export interface GeoInfo {
  /** Uppercase ISO 3166-1 alpha-2, or ''. */
  country: string;
  /** '' when unknown. */
  region: string;
  city: string;
  /** null when unknown. */
  lat: number | null;
  lon: number | null;
}

export const EMPTY_GEO: GeoInfo = { country: '', region: '', city: '', lat: null, lon: null };

const COUNTRY_CODE = /^[A-Z]{2}$/;

/** `country|region|city|lat|lon` (coordinates to 2 decimals, '' when null), or '' without a country. */
export function cityKey(g: Pick<GeoInfo, 'country' | 'region' | 'city' | 'lat' | 'lon'>): string {
  if (g.country === '') return '';
  const name = (v: string) => v.replaceAll('|', '/');
  const coordinate = (v: number | null) => (v === null ? '' : v.toFixed(2));
  return [g.country, name(g.region), name(g.city), coordinate(g.lat), coordinate(g.lon)].join('|');
}

/** Inverse of `cityKey`; null for a malformed key. */
export function parseCityKey(key: string): GeoInfo | null {
  const parts = key.split('|');
  if (parts.length !== 5) return null;
  const [country = '', region = '', city = '', lat = '', lon = ''] = parts;
  if (!COUNTRY_CODE.test(country)) return null;
  const coordinate = (v: string) => (v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : null);
  return { country, region, city, lat: coordinate(lat), lon: coordinate(lon) };
}

/** AI assistants recognised by referrer host. */
export const AI_ASSISTANTS: readonly { name: string; hosts: readonly string[] }[] = [
  { name: 'ChatGPT', hosts: ['chatgpt.com', 'chat.openai.com'] },
  { name: 'Perplexity', hosts: ['perplexity.ai', 'www.perplexity.ai'] },
  { name: 'Gemini', hosts: ['gemini.google.com', 'bard.google.com'] },
  { name: 'Claude', hosts: ['claude.ai'] },
  { name: 'Copilot', hosts: ['copilot.microsoft.com', 'copilot.cloud.microsoft'] },
];

/** The assistant at `host` or a subdomain of its hosts (any case, optional port), else null. */
export function aiAssistantForHost(host: string): string | null {
  const name = host.toLowerCase().replace(/:\d*$/, '');
  const match = AI_ASSISTANTS.find((a) => a.hosts.some((h) => name === h || name.endsWith(`.${h}`)));
  return match?.name ?? null;
}

/** UTC `yyyyMMdd`. */
export function dayKey(epochMs: number): string {
  return new Date(epochMs).toISOString().slice(0, 10).replaceAll('-', '');
}

/** Under the SWA `/api/outreach/*` admin-role rule. */
export const REPORT_PATH = '/api/outreach/analytics/report';
export const REPORT_MAX_DAYS = 366;
export const REPORT_TOP_N = 50;
export const REPORT_CITY_TOP_N = 200;
/** The admin chart's range choices in days; 30 is the default. */
export const CHART_RANGES = [7, 30, 90] as const;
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
  /** One entry per date in the range, including zero days. `imported` is the baseline part of `views`. */
  days: { date: string; views: number; uniques: number; imported: number }[];
  /** Views relative to today (UTC), independent of `from`/`to`; baseline included for `blog` and `all`. */
  windows: { last7: number; last30: number; allTime: number };
  // Each CountRow list is sorted by views descending, then key ascending, and capped at REPORT_TOP_N
  // (`cities` at REPORT_CITY_TOP_N).
  paths: CountRow[];
  referrers: CountRow[];
  countries: CountRow[];
  devices: CountRow[];
  browsers: CountRow[];
  os: CountRow[];
  utmSources: CountRow[];
  /** Keys from `cityKey`. */
  cities: CountRow[];
  /** Keys are assistant names. */
  aiReferrers: CountRow[];
  /** Blog articles; empty for site `main`. */
  posts: PostRow[];
  /** `CROSS_SITE_REFERRERS_SINCE`: earlier days lack referrals between our two sites. */
  referrersSince?: string;
  /** Imported history; null for site `main`. */
  baseline: { source: 'hashnode'; through: string; allTime: number } | null;
}

export interface PostRow {
  slug: string;
  title: string;
  /** Read time, null when unknown. */
  minutes: number | null;
  /** Views in the report's range. */
  views: number;
  allTime: number;
  /** Baseline views included in `allTime`. */
  imported: number;
}

/** File under `api/data/`, written from the blog build's `search-index.json`. */
export const BLOG_POSTS_MANIFEST_FILE = 'blog-posts.json';

export interface BlogPostMeta {
  slug: string;
  title: string;
  minutes: number;
  date: string;
}

/** Posts in a `search-index.json`-shaped array. Invalid entries are skipped; bad input gives []. Never throws. */
export function parseBlogPostsManifest(text: string): BlogPostMeta[] {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return [];
  }
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((entry: unknown) => {
    const { url, title, minutes, date } = (entry ?? {}) as Record<string, unknown>;
    const slug = typeof url === 'string' ? /^\/([^/?#]+)$/.exec(url)?.[1] : undefined;
    if (!slug || typeof title !== 'string') return [];
    if (typeof minutes !== 'number' || !Number.isInteger(minutes) || minutes <= 0) return [];
    return [{ slug, title, minutes, date: typeof date === 'string' ? date : '' }];
  });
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
  const ref = params.get('ref') || params.get('source');
  if (source) payload.us = source;
  if (medium) payload.um = medium;
  if (campaign) payload.uc = campaign;
  if (ref) payload.rf = ref;
  if (isWidth(opts.width)) payload.w = opts.width;
  return opts.send(opts.endpoint, JSON.stringify(payload));
}
