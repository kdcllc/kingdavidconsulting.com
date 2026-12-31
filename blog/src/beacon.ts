import { HIT_ENDPOINT, sendPageView } from '../../api/src/shared/analytics';

declare global {
  interface Window {
    clarity?: ((...args: unknown[]) => void) & { q?: unknown[] };
  }
}

const CLARITY_ID = 'ukfbb7ttam';

// Queue calls until Clarity's own tag loads; an existing window.clarity means it already started.
function startClarity() {
  if (window.clarity) return;
  window.clarity =
    window.clarity ||
    function () {
      // eslint-disable-next-line prefer-rest-params -- Clarity's queue expects the arguments object
      (window.clarity!.q = window.clarity!.q || []).push(arguments);
    };
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.clarity.ms/tag/${CLARITY_ID}`;
  document.head.appendChild(script);

  const params = new URLSearchParams(location.search);
  for (const key of ['utm_source', 'utm_campaign']) {
    const value = params.get(key);
    if (value) window.clarity('set', key, value);
  }
}

// Bundled to /b.js: one page view per load and Clarity (production host only), neither in automated browsers.
if (!navigator.webdriver) {
  if (typeof navigator.sendBeacon === 'function') {
    sendPageView({
      endpoint: HIT_ENDPOINT,
      location,
      referrer: document.referrer,
      width: innerWidth,
      send: (u, b) => navigator.sendBeacon(u, b),
    });
  }
  // Localhost and preview hosts must not record Clarity sessions.
  if (location.hostname === 'tech.kingdavidconsulting.com') startClarity();
}
