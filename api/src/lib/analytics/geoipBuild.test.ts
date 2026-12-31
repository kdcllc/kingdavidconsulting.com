import { Readable } from 'node:stream';
import { gunzipSync, gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { GEO_MAX_BYTES, buildGeoDb, buildGeoFile, ipBytes } from './geoipBuild.js';

const row = (from: string, to: string, country = 'AU', city = 'Brisbane', lat = '-27.4767', lon = '153.017') =>
  `${from},${to},OC,${country},Queensland,${city},${lat},${lon}`;

/** Decodes the layout: locations, then (start, index) entries per family. */
function decode(bytes: Uint8Array) {
  const db = Buffer.from(bytes);
  let at = 7;
  const take = (n: number) => db.subarray(at, (at += n));
  const text = () => take(take(1).readUInt8()).toString('utf8');
  const locations = Array.from({ length: take(4).readUInt32BE() }, () => [
    take(2).toString(),
    text(),
    text(),
    take(2).readInt16BE(),
    take(2).readInt16BE(),
  ]);
  const section = (width: number) =>
    Array.from({ length: take(4).readUInt32BE() }, () => [take(width).toString('hex'), take(3).readUIntBE(0, 3)]);
  const v4 = section(4);
  const v6 = section(6);
  return { magic: db.toString('latin1', 0, 7), locations, v4, v6, rest: db.length - at };
}

const NONE = 0xffffff;

describe('buildGeoDb', () => {
  it('merges adjacent same-location ranges, marks gaps and rounds coordinates to 2 decimals', () => {
    const db = decode(
      buildGeoDb(
        [
          row('1.0.0.0', '1.0.0.255'),
          row('1.0.1.0', '1.0.1.255', 'au', 'Brisbane', '-27.4801', '153.0199'),
          row('1.0.2.0', '1.0.2.255', 'ZZ'),
          row('1.0.3.0', '1.0.3.255'),
          row('1.0.4.0', '1.0.4.255', 'US', '"Washington, D.C. ""DC"""', '', ''),
          row('255.0.0.0', '255.255.255.255', ''),
          row('2001:200::', '2001:200:0:ffff:ffff:ffff:ffff:ffff'),
          row('2001:200:1::', '2001:200:1:ffff:ffff:ffff:ffff:ffff'),
        ].join('\r\n'),
      ),
    );
    expect(db.magic).toBe('KDCGEO2');
    expect(db.locations).toEqual([
      ['AU', 'Queensland', 'Brisbane', -2748, 15302],
      ['US', 'Queensland', 'Washington, D.C. "DC"', -32768, -32768],
    ]);
    expect(db.v4).toEqual([
      ['01000000', 0],
      ['01000200', NONE],
      ['01000300', 0],
      ['01000400', 1],
      ['01000500', NONE],
    ]);
    expect(db.v6).toEqual([
      ['200102000000', 0],
      ['200102000002', NONE],
    ]);
    expect(db.rest).toBe(0);
  });

  it('gives a /48 shared by several rows to the first one', () => {
    const db = decode(
      buildGeoDb([row('2400::', '2400::ff'), row('2400::100', '2400:0:1::', 'JP'), row('2400:0:1::1', '2400:0:1::2', 'IN')]),
    );
    expect(db.v6).toEqual([
      ['240000000000', 0],
      ['240000000001', 1],
      ['240000000002', NONE],
    ]);
  });

  it.each([
    ['1.0.0.0,1.0.0.255,AU', 'expected'],
    [row('1.0.0.999', '1.0.0.255'), 'invalid IP'],
    [row('1.0.0.0', '::1'), 'mixed'],
    [row('1.0.0.9', '1.0.0.1'), 'after its end'],
    [row('1.0.0.0', '1.0.0.255', 'AUS'), 'country code'],
    [row('1.0.0.0', '1.0.0.255', 'AU', 'x', '91'), 'invalid coordinate'],
    [row('1.0.0.0', '1.0.0.255', 'AU', 'x', '0', 'east'), 'invalid coordinate'],
    [row('2.0.0.255', '2.0.1.0'), 'out of order'],
  ])('names the line number of the malformed line %s', (line, reason) => {
    expect(() => buildGeoDb(`${row('2.0.0.0', '2.0.0.255')}\n${line}\n`)).toThrow(new RegExp(`line 2: .*${reason}`));
  });
});

describe('buildGeoFile', () => {
  const csv = `${row('1.0.0.0', '1.0.0.255', 'AU', 'Zürich')}\n${row('1.0.1.0', '1.0.1.255', 'US')}`;
  const stream = (data: Buffer, size = 1) =>
    Readable.from(Array.from({ length: Math.ceil(data.length / size) }, (_, i) => data.subarray(i * size, (i + 1) * size)));

  it.each([
    ['plain', Buffer.from(csv)],
    ['gzipped', gzipSync(csv)],
  ])('builds the same database from a %s CSV split into single bytes', async (_name, data) => {
    const built = await buildGeoFile(stream(data));
    expect(gunzipSync(built.gz)).toEqual(Buffer.from(buildGeoDb(csv)));
    expect(built).toMatchObject({ ranges: 2, locations: 2 });
  });

  it('accepts output exactly at the size limit and rejects one byte over', async () => {
    const { gz } = await buildGeoFile(stream(Buffer.from(csv), 64));
    expect(GEO_MAX_BYTES).toBe(40 * 1024 * 1024);
    await expect(buildGeoFile(stream(Buffer.from(csv), 64), gz.length)).resolves.toMatchObject({ ranges: 2 });
    await expect(buildGeoFile(stream(Buffer.from(csv), 64), gz.length - 1)).rejects.toThrow('byte limit');
  });

  it('rejects a truncated gzip stream', async () => {
    await expect(buildGeoFile(stream(gzipSync(csv).subarray(0, 20), 8))).rejects.toThrow();
  });
});

describe('ipBytes', () => {
  it('parses compressed, mapped and zoned IPv6', () => {
    expect(ipBytes('2001:db8::1')?.toString('hex')).toBe('20010db8000000000000000000000001');
    expect(ipBytes('::ffff:1.2.3.4')?.toString('hex')).toBe('00000000000000000000ffff01020304');
    expect(ipBytes('fe80::1%eth0')?.toString('hex')).toBe('fe800000000000000000000000000001');
    expect(ipBytes('nope')).toBeNull();
  });
});
