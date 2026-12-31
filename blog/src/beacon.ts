import { HIT_ENDPOINT, sendPageView } from '../../api/src/shared/analytics';

// Bundled to /b.js: one page view per load, none from automated browsers.
if (typeof navigator.sendBeacon === 'function' && !navigator.webdriver) {
  sendPageView({
    endpoint: HIT_ENDPOINT,
    location,
    referrer: document.referrer,
    width: innerWidth,
    send: (u, b) => navigator.sendBeacon(u, b),
  });
}
