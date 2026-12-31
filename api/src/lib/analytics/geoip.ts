/** In-process IP to country lookup over the database described in geoipBuild.ts. The caller supplies the bytes. */
import { BlockList } from 'node:net';
import { gunzipSync } from 'node:zlib';
import { GEO_MAGIC, ipBytes } from './geoipBuild.js';

interface Section {
  entries: Buffer;
  width: number;
}

interface GeoDb {
  countries: string[];
  v4: Section;
  v6: Section;
}

const privateRanges = new BlockList();
for (const [net, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.168.0.0', 16],
] as const) {
  privateRanges.addSubnet(net, prefix, 'ipv4');
}
for (const [net, prefix] of [
  ['::', 127],
  ['fc00::', 7],
  ['fe80::', 10],
] as const) {
  privateRanges.addSubnet(net, prefix, 'ipv6');
}

const MAPPED_PREFIX = Buffer.from('00000000000000000000ffff', 'hex');

function parse(data: Buffer): GeoDb {
  if (data.toString('latin1', 0, GEO_MAGIC.length) !== GEO_MAGIC) throw new Error('bad magic');
  let offset = GEO_MAGIC.length;
  const total = data.readUInt8(offset++);
  const countries: string[] = [];
  for (let i = 0; i < total; i++, offset += 2) countries.push(data.toString('latin1', offset, offset + 2));

  const section = (width: number): Section => {
    const length = data.readUInt32BE(offset) * (width * 2 + 1);
    offset += 4;
    const entries = data.subarray(offset, offset + length);
    if (entries.length !== length) throw new Error('truncated');
    offset += length;
    return { entries, width };
  };
  const v4 = section(4);
  const v6 = section(16);
  if (offset !== data.length) throw new Error('unexpected trailing bytes');
  return { countries, v4, v6 };
}

/** Binary search for the last range starting at or before the key, then check that range's end. */
function find({ entries, width }: Section, key: Buffer): number | null {
  const size = width * 2 + 1;
  let low = 0;
  let high = entries.length / size;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (entries.compare(key, 0, width, mid * size, mid * size + width) <= 0) low = mid + 1;
    else high = mid;
  }
  if (low === 0) return null;
  const endAt = (low - 1) * size + width;
  return entries.compare(key, 0, width, endAt, endAt + width) >= 0 ? entries.readUInt8(endAt + width) : null;
}

/** Same port and bracket handling as clientIp in lib/http.ts. */
function stripPort(ip: string): string {
  return /^(\d{1,3}(?:\.\d{1,3}){3}):\d+$/.exec(ip)?.[1] ?? /^\[([^\]]+)\](?::\d+)?$/.exec(ip)?.[1] ?? ip;
}

/**
 * Returns a lookup giving the uppercase ISO alpha-2 country of an IP, or '' when unknown, private, invalid, or
 * there is no database. Never throws; a corrupt database is reported once through `log`.
 */
export function createGeoLookup(gz: Uint8Array | null, log: (message: string) => void = () => {}): (ip: string) => string {
  let db: GeoDb | null = null;
  if (gz) {
    try {
      db = parse(gunzipSync(gz));
    } catch (error) {
      log(`geoip: database unreadable, countries will be blank: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  return (ip) => {
    if (!db) return '';
    let key = ipBytes(stripPort(ip.trim()));
    if (!key) return '';
    if (key.length === 16 && key.subarray(0, 12).equals(MAPPED_PREFIX)) key = key.subarray(12);
    const isV4 = key.length === 4;
    const address = isV4 ? key.join('.') : (key.toString('hex').match(/.{4}/g) ?? []).join(':');
    if (privateRanges.check(address, isV4 ? 'ipv4' : 'ipv6')) return '';
    const index = find(isV4 ? db.v4 : db.v6, key);
    return index === null ? '' : (db.countries[index] ?? '');
  };
}
