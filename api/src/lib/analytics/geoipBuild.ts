/**
 * Converts DB-IP "IP to City Lite" CSV (CC BY 4.0) to the compact city database read by geoip.ts.
 *
 * Input rows are `start,end,continent,country,region,city,lat,lon` (fields may be quoted), ascending and not
 * overlapping within each address family.
 *
 * Binary layout (all integers big-endian; gzipped on disk):
 *
 *   magic      7 bytes   "KDCGEO2"
 *   locations  uint32 count, then count x (2 ASCII bytes country, uint8 length + UTF-8 region,
 *              uint8 length + UTF-8 city, int16 lat x 100, int16 lon x 100; NO_COORDINATE when unknown)
 *   IPv4       uint32 count, then count x (uint32 start, uint24 location index), sorted by start
 *   IPv6       uint32 count, then count x (first 6 bytes (/48) of the start, uint24 location index), sorted
 *
 * A range lasts until the next start; NO_LOCATION marks a gap. An IPv6 /48 shared by several rows takes the
 * location of the first one.
 */
import { isIP } from 'node:net';
import { pipeline } from 'node:stream/promises';
import { StringDecoder } from 'node:string_decoder';
import { createGunzip, gzipSync } from 'node:zlib';

export const GEO_MAGIC = 'KDCGEO2';
export const NO_LOCATION = 0xffffff;
export const NO_COORDINATE = -32768;
/** Largest gzipped database `buildGeoFile` accepts. */
export const GEO_MAX_BYTES = 40 * 1024 * 1024;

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

function csvFields(line: string): string[] {
  if (!line.includes('"')) return line.split(',');
  return Array.from(line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g), (m) => m[1]?.replaceAll('""', '"') ?? m[2] ?? '');
}

/** Growable list of fixed-width (start key, location index) entries for one address family. */
class Ranges {
  private data = Buffer.alloc(1024);
  private last = NO_LOCATION;
  /** First key not yet covered. */
  private next = 0;
  private previousEnd: Buffer | null = null;
  count = 0;
  located = 0;

  constructor(private readonly width: 4 | 6) {}

  private push(key: number, location: number): void {
    // The same location as the previous entry simply extends it.
    if (location === this.last) return;
    const size = this.width + 3;
    const at = this.count * size;
    if (at + size > this.data.length) this.data = Buffer.concat([this.data, Buffer.alloc(this.data.length)]);
    this.data.writeUIntBE(key, at, this.width);
    this.data.writeUIntBE(location, at + this.width, 3);
    this.last = location;
    this.count++;
    if (location !== NO_LOCATION) this.located++;
  }

  /** False when the row is out of order or overlaps the previous one. */
  add(start: Buffer, end: Buffer, location: number): boolean {
    if (this.previousEnd && Buffer.compare(start, this.previousEnd) <= 0) return false;
    this.previousEnd = end;
    if (location === NO_LOCATION) return true;
    const from = Math.max(start.readUIntBE(0, this.width), this.next);
    const to = end.readUIntBE(0, this.width);
    if (from > to) return true;
    if (from > this.next) this.push(this.next, NO_LOCATION);
    this.push(from, location);
    this.next = to + 1;
    return true;
  }

  finish(): Buffer {
    if (this.next < 256 ** this.width) this.push(this.next, NO_LOCATION);
    const count = Buffer.alloc(4);
    count.writeUInt32BE(this.count);
    return Buffer.concat([count, this.data.subarray(0, this.count * (this.width + 3))]);
  }
}

function text(value: string): Buffer {
  let bytes = Buffer.from(value);
  for (let chars = value.length - 1; bytes.length > 255; chars--) bytes = Buffer.from(value.slice(0, chars));
  return Buffer.concat([Buffer.from([bytes.length]), bytes]);
}

function createBuilder() {
  const locations = new Map<string, number>();
  const records: Buffer[] = [];
  const v4 = new Ranges(4);
  const v6 = new Ranges(6);
  let lines = 0;

  function location(code: string, region: string, city: string, lat: number, lon: number): number {
    const key = `${code}|${region}|${city}|${lat}|${lon}`;
    let index = locations.get(key);
    if (index === undefined) {
      index = records.length;
      if (index === NO_LOCATION) throw new Error('too many locations');
      const coordinates = Buffer.alloc(4);
      coordinates.writeInt16BE(lat, 0);
      coordinates.writeInt16BE(lon, 2);
      records.push(Buffer.concat([Buffer.from(code), text(region), text(city), coordinates]));
      locations.set(key, index);
    }
    return index;
  }

  return {
    add(raw: string): void {
      lines++;
      const line = raw.trim();
      if (!line) return;
      const fail = (reason: string) => new Error(`geoip csv line ${lines}: ${reason}`);

      const fields = csvFields(line);
      if (fields.length !== 8) throw fail('expected start,end,continent,country,region,city,lat,lon');
      const [from = '', to = '', , country = '', region = '', city = '', lat = '', lon = ''] = fields;
      const start = ipBytes(from);
      const end = ipBytes(to);
      if (!start || !end) throw fail('invalid IP address');
      if (start.length !== end.length) throw fail('mixed address families');
      if (Buffer.compare(start, end) > 0) throw fail('range start is after its end');
      if (!/^([A-Za-z]{2})?$/.test(country)) throw fail('invalid country code');

      const coordinate = (value: string, limit: number) => {
        if (value === '') return NO_COORDINATE;
        const degrees = Number(value);
        if (!(Math.abs(degrees) <= limit)) throw fail('invalid coordinate');
        return Math.round(degrees * 100);
      };
      const code = country.toUpperCase();
      const index = code === '' || code === 'ZZ' ? NO_LOCATION : location(code, region, city, coordinate(lat, 90), coordinate(lon, 180));
      if (!(start.length === 4 ? v4 : v6).add(start, end, index)) throw fail('range is out of order or overlaps the previous one');
    },

    finish() {
      const count = Buffer.alloc(4);
      count.writeUInt32BE(records.length);
      const db = Buffer.concat([Buffer.from(GEO_MAGIC), count, ...records, v4.finish(), v6.finish()]);
      return { db, ranges: v4.located + v6.located, locations: records.length };
    },
  };
}

function* splitLines(csv: string): Iterable<string> {
  for (let at = 0; at < csv.length;) {
    const end = csv.indexOf('\n', at);
    yield csv.slice(at, end === -1 ? csv.length : end);
    at = end === -1 ? csv.length : end + 1;
  }
}

/** Builds the uncompressed database from CSV text or lines. Throws, naming the line number, on the first bad line. */
export function buildGeoDb(csv: string | Iterable<string>): Uint8Array {
  const builder = createBuilder();
  for (const line of typeof csv === 'string' ? splitLines(csv) : csv) builder.add(line);
  return builder.finish().db;
}

/**
 * Streams a plain or gzipped CSV (detected by the magic bytes 1f 8b) into the gzipped database.
 * Throws on a bad line, a corrupt stream, or output larger than `maxBytes`.
 */
export async function buildGeoFile(
  source: AsyncIterable<Buffer>,
  maxBytes = GEO_MAX_BYTES,
): Promise<{ gz: Buffer; ranges: number; locations: number }> {
  const chunks = source[Symbol.asyncIterator]();
  let head = Buffer.alloc(0);
  while (head.length < 2) {
    const chunk = await chunks.next();
    if (chunk.done) break;
    head = Buffer.concat([head, chunk.value]);
  }
  async function* replay() {
    yield head;
    for (let chunk = await chunks.next(); !chunk.done; chunk = await chunks.next()) yield chunk.value;
  }

  const builder = createBuilder();
  const consume = async (input: AsyncIterable<Buffer>) => {
    const decoder = new StringDecoder('utf8');
    let rest = '';
    for await (const chunk of input) {
      const lines = (rest + decoder.write(chunk)).split('\n');
      rest = lines.pop() ?? '';
      for (const line of lines) builder.add(line);
    }
    builder.add(rest + decoder.end());
  };
  if (head[0] === 0x1f && head[1] === 0x8b) await pipeline(replay, createGunzip(), consume);
  else await pipeline(replay, consume);

  const { db, ranges, locations } = builder.finish();
  const gz = gzipSync(db);
  if (gz.length > maxBytes) throw new Error(`database is ${gz.length} bytes, over the ${maxBytes} byte limit`);
  return { gz, ranges, locations };
}
