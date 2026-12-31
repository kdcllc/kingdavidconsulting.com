import { gzipSync } from 'node:zlib';
import { describe, expect, it, vi } from 'vitest';
import { createGeoLookup } from './geoip.js';
import { buildGeoDb } from './geoipBuild.js';

const db = buildGeoDb(`1.0.0.0,1.0.0.255,AU
1.0.2.0,1.0.2.255,CN
10.0.0.0,10.0.0.255,US
2001:200::,2001:200:ffff:ffff:ffff:ffff:ffff:ffff,JP
2001:db8::,2001:db8::ff,DE
fd00::,fd00::ff,US
`);
const lookup = createGeoLookup(gzipSync(db));

describe('createGeoLookup', () => {
  it.each([
    ['0.255.255.255', ''],
    ['1.0.0.0', 'AU'],
    ['1.0.0.255', 'AU'],
    ['1.0.1.0', ''],
    ['1.0.2.0', 'CN'],
    ['1.0.2.255', 'CN'],
    ['1.0.3.0', ''],
    ['2001:1ff:ffff:ffff:ffff:ffff:ffff:ffff', ''],
    ['2001:200::', 'JP'],
    ['2001:200:ffff:ffff:ffff:ffff:ffff:ffff', 'JP'],
    ['2001:201::', ''],
  ])('looks up the range edge %s', (ip, country) => {
    expect(lookup(ip)).toBe(country);
  });

  it.each([
    ['::ffff:1.0.0.1', 'AU'],
    ['::ffff:100:201', 'CN'],
    ['::ffff:9.9.9.9', ''],
    ['1.0.0.1:5678', 'AU'],
    ['[2001:db8::1]:443', 'DE'],
    ['[2001:db8::1]', 'DE'],
  ])('normalizes %s', (ip, country) => {
    expect(lookup(ip)).toBe(country);
  });

  it.each(['10.0.0.1', '::ffff:10.0.0.1', 'fd00::1', '::1'])('returns nothing for the private address %s', (ip) => {
    expect(lookup(ip)).toBe('');
  });

  it.each(['', 'unknown', '1.2.3', '1.0.0.1:x', '[1.0.0.1', 'gggg::1'])('returns nothing for the invalid input "%s"', (ip) => {
    expect(lookup(ip)).toBe('');
  });

  it('returns nothing without data and does not log', () => {
    const log = vi.fn();
    expect(createGeoLookup(null, log)('1.0.0.1')).toBe('');
    expect(log).not.toHaveBeenCalled();
  });

  it.each([
    ['not gzip', Buffer.from('nope')],
    ['bad magic', gzipSync('nope')],
    ['truncated', gzipSync(db.subarray(0, db.length - 1))],
    ['trailing bytes', gzipSync(Buffer.concat([db, Buffer.from([0])]))],
  ])('logs a corrupt file (%s) once and returns nothing', (_name, gz) => {
    const log = vi.fn();
    const broken = createGeoLookup(gz, log);
    expect(broken('1.0.0.1')).toBe('');
    expect(broken('2001:200::1')).toBe('');
    expect(log).toHaveBeenCalledTimes(1);
  });

  it('does not throw on a corrupt file without a logger', () => {
    expect(createGeoLookup(Buffer.from('nope'))('1.0.0.1')).toBe('');
  });
});
