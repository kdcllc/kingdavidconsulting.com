// POST /api/hit: one anonymous page view from either site. The IP and user agent are hashed, never stored or logged.
import { createHash, randomBytes } from 'node:crypto';
import {
  dayKey,
  deviceForWidth,
  parseHitPayload,
  SITE_HOSTS,
  siteForHost,
  type GeoInfo,
  type HitEntity,
  type Site,
} from '../../shared/analytics.js';
import { clientIp, type Req, type Res } from '../http.js';
import type { Limiter } from '../ratelimit.js';
import type { AnalyticsStore } from './store.js';
import { isBot, parseUa } from './ua.js';

export interface HitDeps {
  store: AnalyticsStore;
  geo: (ip: string) => GeoInfo;
  salt: (day: string) => Promise<string>;
  limiter: Limiter;
  now(): number;
  log(...a: unknown[]): void;
  retention: () => Promise<void>;
}

const NEWEST_FIRST = 9999999999999;

// The UTC day this instance last started retention.
let retentionDay = '';

const sha256 = (text: string): string => createHash('sha256').update(text).digest('hex');

const code = (err: unknown): unknown => {
  const e = err as { statusCode?: number; code?: string; name?: string };
  return e?.statusCode ?? e?.code ?? e?.name;
};

function hostname(url: string | undefined): string {
  if (!url) return '';
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return '';
  }
}

function siteOf(headers: Record<string, string>): Site | null {
  return siteForHost(hostname(headers.origin ?? headers.referer));
}

const isPrefetch = (headers: Record<string, string>): boolean =>
  [headers.purpose, headers['sec-purpose']].some((v) => v?.toLowerCase().includes('prefetch'));

const REF_PARAM = /^[a-z0-9.-]{1,100}$/;

/**
 * The referrer's host: blank on the hit's own site, and our other site under its canonical host. A valid `rf`
 * link value stands in only when the browser sent no referrer.
 */
function refHostFor(site: Site, referrer: string | undefined, rf = ''): string {
  if (referrer === undefined) {
    const value = rf.trim().toLowerCase();
    return REF_PARAM.test(value) ? value : '';
  }
  const host = hostname(referrer);
  const from = siteForHost(host);
  if (from === null) return host;
  return from === site ? '' : (SITE_HOSTS[from][0] ?? host);
}

async function record(req: Req, deps: HitDeps): Promise<void> {
  const { headers } = req;
  const ua = headers['user-agent'] ?? '';
  const site = siteOf(headers);
  if (!site || isBot(ua) || isPrefetch(headers)) return;
  const parsed = parseHitPayload(req.text ?? '');
  if (!parsed.ok) return;
  const payload = parsed.value;

  const time = deps.now();
  const day = dayKey(time);
  const salt = await deps.salt(day);
  const ip = clientIp(headers);
  try {
    if (!(await deps.limiter.check(`h:${sha256(`${salt}|ip|${ip}`)}`))) return;
  } catch (err) {
    deps.log('hit limiter failed', code(err));
  }

  const { country, region, city, lat, lon } = deps.geo(ip);
  const entity: HitEntity = {
    partitionKey: `${site}-${day}`,
    rowKey: `${String(NEWEST_FIRST - time).padStart(13, '0')}-${randomBytes(4).toString('hex')}`,
    path: payload.p,
    refHost: refHostFor(site, payload.r, payload.rf),
    utmSource: payload.us ?? '',
    utmMedium: payload.um ?? '',
    utmCampaign: payload.uc ?? '',
    country,
    region,
    city,
    ...(lat !== null && { lat }),
    ...(lon !== null && { lon }),
    device: deviceForWidth(payload.w),
    ...parseUa(ua),
    visitor: sha256(`${salt}|${site}|${ip}|${ua}`),
  };
  try {
    await deps.store.addHit(entity);
  } catch (err) {
    deps.log('hit addHit failed', code(err));
  }

  if (retentionDay === day) return;
  retentionDay = day; // set before awaiting, so concurrent hits start it once
  try {
    await deps.retention();
  } catch (err) {
    deps.log('hit retention failed', code(err));
  }
}

/** Always 204 for a POST, so a beacon never retries and a probe learns nothing. */
export async function handleHit(req: Req, deps: HitDeps): Promise<Res> {
  const headers = { 'Cache-Control': 'no-store' };
  if (req.method !== 'POST') return { status: 405, headers: { ...headers, Allow: 'POST' } };
  try {
    await record(req, deps);
  } catch (err) {
    deps.log('hit failed', code(err));
  }
  return { status: 204, headers };
}
