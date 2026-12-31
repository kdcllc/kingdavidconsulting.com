import { describe, expect, it } from 'vitest';
import { buildGeoDb, ipBytes } from './geoipBuild.js';

const CSV = `2.0.0.0,2.0.0.255,FR
1.0.0.0,1.0.0.255,AU
1.0.1.0,1.0.3.255,cn
3.0.0.0,3.0.0.255,ZZ
4.0.0.0,4.0.0.255,
5.0.0.0,5.0.0.255,AU
2001:200::,2001:200:ffff:ffff:ffff:ffff:ffff:ffff,JP
2001:db8::,2001:db8::ffff,ZZ
2a00::,2a00::ff,DE
2400::,2400::ff,IN
`;

describe('buildGeoDb', () => {
  it('writes the header, country table and sorted sections, dropping ZZ and empty codes', () => {
    const db = Buffer.from(buildGeoDb(CSV));
    expect(db.toString('latin1', 0, 7)).toBe('KDCGEO1');
    const total = db.readUInt8(7);
    expect(db.toString('latin1', 8, 8 + total * 2)).toBe('FRAUCNJPDEIN');

    let offset = 8 + total * 2;
    expect(db.readUInt32BE(offset)).toBe(4);
    offset += 4;
    expect([0, 1, 2, 3].map((i) => db.readUInt32BE(offset + i * 9))).toEqual([0x01000000, 0x01000100, 0x02000000, 0x05000000]);
    offset += 4 * 9;
    expect(db.readUInt32BE(offset)).toBe(3);
    offset += 4;
    expect([0, 1, 2].map((i) => db.toString('hex', offset + i * 33, offset + i * 33 + 2))).toEqual(['2001', '2400', '2a00']);
    expect(db.length).toBe(offset + 3 * 33);
  });

  it.each([
    ['1.0.0.0,1.0.0.255', 'expected'],
    ['1.0.0.999,1.0.0.255,AU', 'invalid IP'],
    ['1.0.0.0,::1,AU', 'mixed'],
    ['1.0.0.9,1.0.0.1,AU', 'after its end'],
    ['1.0.0.0,1.0.0.255,AUS', 'country code'],
  ])('names the line number of the malformed line %s', (line, reason) => {
    expect(() => buildGeoDb(`2.0.0.0,2.0.0.255,FR\n${line}\n`)).toThrow(new RegExp(`line 2: .*${reason}`));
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
