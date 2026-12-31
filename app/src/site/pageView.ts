// Cookieless page-view beacon of the main site. Nothing is stored in the browser.
import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { HIT_PATH, sendPageView } from '../../../api/src/shared/analytics.ts';
import { CONTACT_STATUS_ROUTES, siteRoutes } from './routes.ts';

// Exact paths only, so the not-found view (mistyped or scanned URLs) is never counted.
const COUNTED_PATHS: ReadonlySet<string> = new Set([...siteRoutes, ...CONTACT_STATUS_ROUTES].map((r) => r.path));

/**
 * Send one page view. False without sending for automated browsers, browsers without `sendBeacon`,
 * paths that are not a real page, and wherever `sendPageView` declines (other hosts and the admin area).
 */
export function trackPageView(
  loc: Pick<Location, 'pathname' | 'search' | 'hostname'>,
  referrer: string,
  nav: Pick<Navigator, 'sendBeacon' | 'webdriver'> | undefined,
  width: number,
): boolean {
  if (!nav || nav.webdriver || !nav.sendBeacon) return false;
  if (!COUNTED_PATHS.has(loc.pathname)) return false;
  return sendPageView({
    endpoint: HIT_PATH,
    location: loc,
    referrer,
    width,
    send: (url, body) => nav.sendBeacon(url, body),
  });
}

/** Counts the first load and each in-app path change. Renders nothing, so hydration is unaffected. */
export function PageViewTracker() {
  const { pathname } = useLocation();
  // Survives StrictMode's double effect run, so one path is never counted twice in a row.
  const previous = useRef<string | null>(null);

  useEffect(() => {
    const last = previous.current;
    if (last === pathname) return;
    previous.current = pathname;
    const { origin, hostname, search } = window.location;
    // An in-app navigation reports the previous page, which the API treats as same-site.
    const referrer = last === null ? document.referrer : `${origin}${last}`;
    trackPageView({ pathname, search, hostname }, referrer, navigator, window.innerWidth);
  }, [pathname]);

  return null;
}
