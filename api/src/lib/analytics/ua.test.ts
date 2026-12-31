import { describe, expect, it } from 'vitest';
import { isBot, parseUa } from './ua.js';

const WEBKIT = 'AppleWebKit/537.36 (KHTML, like Gecko)';

describe('isBot', () => {
  it('drops empty and short user agents, with the boundary at 20 characters', () => {
    expect(isBot('')).toBe(true);
    expect(isBot('a'.repeat(19))).toBe(true);
    expect(isBot('a'.repeat(20))).toBe(false);
  });

  it.each(['Googlebot/2.1', 'CURL/8.0', 'Java/17', 'HeadlessChrome', 'UptimeRobot', 'python-requests/2'])('drops %s', (name) => {
    expect(isBot(`Mozilla/5.0 (compatible; ${name})`)).toBe(true);
  });
});

describe('parseUa', () => {
  it.each([
    [`Mozilla/5.0 (Windows NT 10.0) ${WEBKIT} Chrome/130 Safari/537.36 Edg/130`, 'Edge', 'Windows'],
    [`Mozilla/5.0 (Windows NT 10.0) ${WEBKIT} Chrome/130 Safari/537.36 OPR/115`, 'Opera', 'Windows'],
    [`Mozilla/5.0 (Linux; Android 14) ${WEBKIT} SamsungBrowser/26 Chrome/120 Safari/537.36`, 'Samsung Internet', 'Android'],
    [`Mozilla/5.0 (X11; CrOS x86_64 1) ${WEBKIT} Chrome/130 Safari/537.36`, 'Chrome', 'ChromeOS'],
    ['Mozilla/5.0 (X11; Linux x86_64; rv:130) Gecko/20100101 Firefox/130.0', 'Firefox', 'Linux'],
    [`Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) ${WEBKIT} Version/18 Safari/605.1`, 'Safari', 'macOS'],
    [`Mozilla/5.0 (iPhone; CPU iPhone OS 18 like Mac OS X) ${WEBKIT} CriOS/130 Safari/604.1`, 'Chrome', 'iOS'],
    ['SomethingElse/1.0 (unknown device)', 'other', 'other'],
  ])('reads %s', (ua, browser, os) => {
    expect(parseUa(ua)).toEqual({ browser, os });
  });
});
