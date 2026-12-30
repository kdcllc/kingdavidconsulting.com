// First-touch attribution (UTM, external referrer, landing path), kept in sessionStorage for the contact form.
import { sanitizeAttribution } from '../site/contactContract';
import type { ContactAttribution } from '../site/contactContract';
import { SITE_ORIGIN } from '../site/routes';

const STORAGE_KEY = 'kdc_attribution';
// The apex and www hosts are both this site, whichever one served the page.
const SITE_ORIGINS = [SITE_ORIGIN, SITE_ORIGIN.replace('//', '//www.')];

type Store = Pick<Storage, 'getItem' | 'setItem'>;
type Loc = { search: string; pathname: string };

/** sessionStorage, or an empty stand-in when the browser throws on merely accessing it (privacy mode). */
export function sessionStore(): Store {
  try {
    return window.sessionStorage;
  } catch {
    return { getItem: () => null, setItem: () => {} };
  }
}

const isExternal = (referrer: string): boolean => {
  try {
    const { origin } = new URL(referrer);
    return !SITE_ORIGINS.includes(origin) && origin !== window.location.origin;
  } catch {
    return false;
  }
};

/** Query params, reading `amp;x` (left by a literal `&amp;` separator) as `x` unless that key exists. */
export const queryParams = (search: string): URLSearchParams => {
  const params = new URLSearchParams(search);
  for (const [key, value] of [...params]) {
    const bare = key.slice('amp;'.length);
    if (key.startsWith('amp;') && !params.has(bare)) params.append(bare, value);
  }
  return params;
};

/** Attribution of one URL and referrer; undefined without a utm_* param or an external referrer. */
export function attributionFrom(loc: Loc, referrer: string): ContactAttribution | undefined {
  const params = queryParams(loc.search);
  const external = isExternal(referrer);
  if (!external && ![...params.keys()].some((key) => key.startsWith('utm_'))) return undefined;
  return sanitizeAttribution({
    source: params.get('utm_source'),
    medium: params.get('utm_medium'),
    campaign: params.get('utm_campaign'),
    content: params.get('utm_content'),
    term: params.get('utm_term'),
    referrer: external ? referrer : undefined,
    landingPath: loc.pathname,
  });
}

/** Store this visit's attribution unless one is already stored (first touch wins). */
export function captureAttribution(loc: Loc, referrer: string, storage: Store): void {
  try {
    if (storage.getItem(STORAGE_KEY) !== null) return;
    const attribution = attributionFrom(loc, referrer);
    if (attribution) storage.setItem(STORAGE_KEY, JSON.stringify(attribution));
  } catch {
    // Storage can be unavailable or full; attribution is optional.
  }
}

/** The stored attribution, re-sanitized; undefined when absent, unreadable or invalid. */
export function readAttribution(storage: Pick<Storage, 'getItem'>): ContactAttribution | undefined {
  try {
    return sanitizeAttribution(JSON.parse(storage.getItem(STORAGE_KEY) ?? 'null'));
  } catch {
    return undefined;
  }
}
