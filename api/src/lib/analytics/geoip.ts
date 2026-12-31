/** In-process IP to city lookup over the database described in geoipBuild.ts. The caller supplies the bytes. */
import { BlockList } from 'node:net';
import { gunzipSync } from 'node:zlib';
import { EMPTY_GEO, type GeoInfo } from '../../shared/analytics.js';
import { GEO_MAGIC, NO_COORDINATE, NO_LOCATION, ipBytes } from './geoipBuild.js';

interface Section {
  entries: Buffer;
  width: number;
}

interface GeoDb {
  locations: GeoInfo[];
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
  const take = (length: number) => {
    const bytes = data.subarray(offset, offset + length);
    if (bytes.length !== length) throw new Error('truncated');
    offset += length;
    return bytes;
  };
  const text = () => take(take(1).readUInt8()).toString('utf8');
  const coordinate = () => {
    const value = take(2).readInt16BE();
    return value === NO_COORDINATE ? null : value / 100;
  };

  const locations: GeoInfo[] = [];
  for (let left = take(4).readUInt32BE(); left > 0; left--) {
    locations.push({ country: take(2).toString('latin1'), region: text(), city: text(), lat: coordinate(), lon: coordinate() });
  }
  const section = (width: number): Section => ({ entries: take(take(4).readUInt32BE() * (width + 3)), width });
  const v4 = section(4);
  const v6 = section(6);
  if (offset !== data.length) throw new Error('unexpected trailing bytes');
  return { locations, v4, v6 };
}

/** Binary search for the location index of the last range starting at or before the key. */
function find({ entries, width }: Section, key: number): number {
  const size = width + 3;
  let low = 0;
  let high = entries.length / size;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (entries.readUIntBE(mid * size, width) <= key) low = mid + 1;
    else high = mid;
  }
  return low === 0 ? NO_LOCATION : entries.readUIntBE((low - 1) * size + width, 3);
}

/** Same port and bracket handling as clientIp in lib/http.ts. */
function stripPort(ip: string): string {
  return /^(\d{1,3}(?:\.\d{1,3}){3}):\d+$/.exec(ip)?.[1] ?? /^\[([^\]]+)\](?::\d+)?$/.exec(ip)?.[1] ?? ip;
}

/**
 * Returns a lookup giving the location of an IP, or EMPTY_GEO when unknown, private, invalid, or there is no
 * database. Never throws; a corrupt or old-format database is reported once through `log`.
 */
export function createGeoLookup(gz: Uint8Array | null, log: (message: string) => void = () => {}): (ip: string) => GeoInfo {
  let db: GeoDb | null = null;
  if (gz) {
    try {
      db = parse(gunzipSync(gz));
    } catch (error) {
      log(`geoip: database unreadable, locations will be blank: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  return (ip) => {
    if (!db) return EMPTY_GEO;
    let key = ipBytes(stripPort(ip.trim()));
    if (!key) return EMPTY_GEO;
    if (key.length === 16 && key.subarray(0, 12).equals(MAPPED_PREFIX)) key = key.subarray(12);
    const isV4 = key.length === 4;
    const address = isV4 ? key.join('.') : (key.toString('hex').match(/.{4}/g) ?? []).join(':');
    if (privateRanges.check(address, isV4 ? 'ipv4' : 'ipv6')) return EMPTY_GEO;
    const index = isV4 ? find(db.v4, key.readUInt32BE()) : find(db.v6, key.readUIntBE(0, 6));
    return db.locations[index] ?? EMPTY_GEO;
  };
}
