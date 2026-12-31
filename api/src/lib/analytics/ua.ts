// User-agent classification for the hit handler: bot filtering and coarse browser and OS families.

const BOT =
  /bot|crawl|spider|slurp|preview|headless|lighthouse|pagespeed|curl|wget|python-requests|axios|go-http|java\/|node-fetch|httpclient|facebookexternalhit|embedly|monitor|uptime/i;
const MIN_UA_LENGTH = 20;

/** True for an empty or implausibly short UA and for known crawlers and HTTP clients. */
export function isBot(ua: string): boolean {
  return ua.length < MIN_UA_LENGTH || BOT.test(ua);
}

// Order matters: most browsers also claim to be Chrome, and Chrome also claims to be Safari.
const BROWSERS: readonly (readonly [string, RegExp])[] = [
  ['Edge', /Edg(e|A|iOS)?\//],
  ['Opera', /OPR\/|OPT\/|Opera/],
  ['Samsung Internet', /SamsungBrowser\//],
  ['Firefox', /Firefox\/|FxiOS\//],
  ['Chrome', /Chrome\/|CriOS\//],
  ['Safari', /Safari\//],
];

// Order matters: iOS UAs say "like Mac OS X", and Android and ChromeOS UAs can say "Linux".
const SYSTEMS: readonly (readonly [string, RegExp])[] = [
  ['iOS', /iPhone|iPad|iPod/],
  ['Android', /Android/],
  ['ChromeOS', /CrOS/],
  ['Windows', /Windows/],
  ['macOS', /Mac OS X|Macintosh/],
  ['Linux', /Linux/],
];

const family = (table: readonly (readonly [string, RegExp])[], ua: string): string =>
  table.find(([, pattern]) => pattern.test(ua))?.[0] ?? 'other';

export function parseUa(ua: string): { browser: string; os: string } {
  return { browser: family(BROWSERS, ua), os: family(SYSTEMS, ua) };
}
