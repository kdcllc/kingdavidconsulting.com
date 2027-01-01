import { gzipSync } from 'node:zlib';
import { describe, expect, it, vi } from 'vitest';
import { EMPTY_GEO } from '../../shared/analytics.js';
import { createGeoLookup } from './geoip.js';
import { buildGeoDb } from './geoipBuild.js';

const rows = [
  ['1.0.0.0', '1.0.0.255', 'AU'],
  ['1.0.2.0', '1.0.2.255', 'CN'],
  ['1.0.4.0', '1.0.4.255', 'ZZ'],
  ['10.0.0.0', '10.0.0.255', 'US'],
  ['2001:200::', '2001:200:ffff:ffff:ffff:ffff:ffff:ffff', 'JP'],
  ['2001:db8::', '2001:db8::ff', 'DE'],
  ['fd00::', 'fd00::ff', 'US'],
] as const;
const db = buildGeoDb(rows.map(([from, to, country]) => `${from},${to},EU,${country},Region,"City, ${country}",48.1372,-11.5755`));
const lookup = createGeoLookup(gzipSync(db));

describe('createGeoLookup', () => {
  it.each(['1.0.0.7', '2001:200::7'])('returns the full location of %s', (ip) => {
    const country = ip.includes(':') ? 'JP' : 'AU';
    expect(lookup(ip)).toEqual({ country, region: 'Region', city: `City, ${country}`, lat: 48.14, lon: -11.58 });
  });

  it('returns nothing for a ZZ range', () => {
    expect(lookup('1.0.4.1')).toEqual(EMPTY_GEO);
  });

  it('rejects the old country format and logs once', () => {
    const log = vi.fn();
    const old = createGeoLookup(gzipSync(Buffer.concat([Buffer.from('KDCGEO1'), Buffer.alloc(9)])), log);
    expect(old('1.0.0.1')).toEqual(EMPTY_GEO);
    expect(old('1.0.0.2')).toEqual(EMPTY_GEO);
    expect(log).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('bad magic'));
  });

  it.each([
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
    expect(lookup(ip).country).toBe(country);
  });

  it('returns nothing for a public address one below the first range', () => {
    const above = createGeoLookup(gzipSync(buildGeoDb(['2.0.0.0,2.0.0.255,EU,FR,Region,City,48.1372,-11.5755'])));
    expect(above('2.0.0.0').country).toBe('FR');
    expect(above('1.255.255.255')).toEqual(EMPTY_GEO);
  });

  it.each([
    ['::ffff:1.0.0.1', 'AU'],
    ['::ffff:100:201', 'CN'],
    ['::ffff:9.9.9.9', ''],
    ['1.0.0.1:5678', 'AU'],
    ['[2001:db8::1]:443', 'DE'],
    ['[2001:db8::1]', 'DE'],
  ])('normalizes %s', (ip, country) => {
    expect(lookup(ip).country).toBe(country);
  });

  it.each(['10.0.0.1', '::ffff:10.0.0.1', 'fd00::1', '::1'])('returns nothing for the private address %s', (ip) => {
    expect(lookup(ip)).toEqual(EMPTY_GEO);
  });

  it.each(['', 'unknown', '1.2.3', '1.0.0.1:x', '[1.0.0.1', 'gggg::1'])('returns nothing for the invalid input "%s"', (ip) => {
    expect(lookup(ip)).toEqual(EMPTY_GEO);
  });

  it('returns nothing without data and does not log', () => {
    const log = vi.fn();
    expect(createGeoLookup(null, log)('1.0.0.1')).toEqual(EMPTY_GEO);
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
    expect(broken('1.0.0.1')).toEqual(EMPTY_GEO);
    expect(broken('2001:200::1')).toEqual(EMPTY_GEO);
    expect(log).toHaveBeenCalledTimes(1);
  });

  it('does not throw on a corrupt file without a logger', () => {
    expect(createGeoLookup(Buffer.from('nope'))('1.0.0.1')).toEqual(EMPTY_GEO);
  });
});
