/**
 * Converts DB-IP "IP to Country Lite" CSV (CC BY 4.0) to the compact country database read by geoip.ts.
 *
 * Binary layout (all integers big-endian; the caller gzips the result):
 *
 *   magic      7 bytes   "KDCGEO1"
 *   countries  uint8 count, then count x 2 ASCII bytes (ISO 3166-1 alpha-2)
 *   IPv4       uint32 count, then count x (uint32 start, uint32 end, uint8 country index), sorted by start
 *   IPv6       uint32 count, then count x (16-byte start, 16-byte end, uint8 country index), sorted by start
 *
 * Range ends are inclusive. Ranges are assumed not to overlap, as in the DB-IP files.
 */
import { isIP } from 'node:net';

export const GEO_MAGIC = 'KDCGEO1';

interface Range {
  start: Buffer;
  end: Buffer;
  country: number;
}

/** Network-order bytes of an IP address (4 for IPv4, 16 for IPv6), or null when it is not one. Zone ids are ignored. */
export function ipBytes(ip: string): Buffer | null {
  const family = isIP(ip);
  if (family === 4) return Buffer.from(ip.split('.').map(Number));
  if (family !== 6) return null;

  let text = ip.split('%')[0] ?? '';
  // Rewrite a dotted IPv4 tail (::ffff:1.2.3.4) as two hex groups.
  const tail = /[^:]*\.[^:]*$/.exec(text)?.[0];
  if (tail) {
    const hex = Buffer.from(tail.split('.').map(Number)).toString('hex');
    text = `${text.slice(0, -tail.length)}${hex.slice(0, 4)}:${hex.slice(4)}`;
  }

  const [head = '', rest] = text.split('::');
  const left = head ? head.split(':') : [];
  const right = rest ? rest.split(':') : [];
  const zeros = Array<string>(8 - left.length - right.length).fill('0');
  const bytes = Buffer.alloc(16);
  [...left, ...zeros, ...right].forEach((group, i) => bytes.writeUInt16BE(parseInt(group, 16), i * 2));
  return bytes;
}

function section(ranges: Range[]): Buffer {
  ranges.sort((a, b) => Buffer.compare(a.start, b.start));
  const count = Buffer.alloc(4);
  count.writeUInt32BE(ranges.length);
  return Buffer.concat([count, ...ranges.flatMap((r) => [r.start, r.end, Buffer.from([r.country])])]);
}

/** Builds the uncompressed database. Throws, naming the line number, on the first malformed line. */
export function buildGeoDb(csv: string): Uint8Array {
  const countries: string[] = [];
  const v4: Range[] = [];
  const v6: Range[] = [];

  csv.split('\n').forEach((raw, i) => {
    const line = raw.trim();
    if (!line) return;
    const fail = (reason: string) => new Error(`geoip csv line ${i + 1}: ${reason}`);

    const fields = line.split(',');
    if (fields.length !== 3) throw fail('expected ip_start,ip_end,country');
    const [from = '', to = '', code = ''] = fields;
    const start = ipBytes(from);
    const end = ipBytes(to);
    if (!start || !end) throw fail('invalid IP address');
    if (start.length !== end.length) throw fail('mixed address families');
    if (Buffer.compare(start, end) > 0) throw fail('range start is after its end');
    if (!/^([A-Za-z]{2})?$/.test(code)) throw fail('invalid country code');

    const iso = code.toUpperCase();
    if (iso === '' || iso === 'ZZ') return;
    let country = countries.indexOf(iso);
    if (country === -1) {
      if (countries.length === 255) throw fail('more than 255 country codes');
      country = countries.push(iso) - 1;
    }
    (start.length === 4 ? v4 : v6).push({ start, end, country });
  });

  return Buffer.concat([
    Buffer.from(GEO_MAGIC),
    Buffer.from([countries.length]),
    Buffer.from(countries.join('')),
    section(v4),
    section(v6),
  ]);
}
