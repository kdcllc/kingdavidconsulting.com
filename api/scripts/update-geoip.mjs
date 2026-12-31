/**
 * Builds api/data/geoip-country.bin.gz from DB-IP's "IP to Country Lite" CSV (CC BY 4.0).
 * Run `npm --prefix api run build` first.
 *
 * Usage: node api/scripts/update-geoip.mjs [--month YYYY-MM] [--out <file>] [--csv <local file>]
 * Exit codes: 0 success, 1 usage or write error, 2 download (or --csv read) failure, 3 parse failure.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { gunzipSync, gzipSync } from 'node:zlib';
import { buildGeoDb } from '../dist/lib/analytics/geoipBuild.js';

function fail(code, message) {
  console.error(`geoip: ${message}`);
  process.exit(code);
}

function previousMonth(month) {
  const [year, m] = month.split('-').map(Number);
  return new Date(Date.UTC(year, m - 2, 1)).toISOString().slice(0, 7);
}

/** Returns the gzipped CSV, or null when that month is not published (404). */
async function download(month) {
  const url = `https://download.db-ip.com/free/dbip-country-lite-${month}.csv.gz`;
  const response = await fetch(url, { signal: AbortSignal.timeout(120_000) });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  return Buffer.from(await response.arrayBuffer());
}

let options;
try {
  options = parseArgs({
    options: {
      month: { type: 'string', default: new Date().toISOString().slice(0, 7) },
      out: { type: 'string', default: fileURLToPath(new URL('../data/geoip-country.bin.gz', import.meta.url)) },
      csv: { type: 'string' },
    },
  }).values;
} catch (error) {
  fail(1, error.message);
}
if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(options.month)) fail(1, `invalid --month ${options.month}, expected YYYY-MM`);

let { month } = options;
let source;
try {
  if (options.csv) {
    source = await readFile(options.csv);
  } else {
    source = await download(month);
    if (!source) {
      month = previousMonth(month);
      source = await download(month);
    }
    if (!source) throw new Error(`no file published for ${options.month} or ${month}`);
  }
} catch (error) {
  fail(2, `${options.csv ? 'read' : 'download'} failed: ${error.message}`);
}

let db;
try {
  db = Buffer.from(buildGeoDb((options.csv ? source : gunzipSync(source)).toString('utf8')));
} catch (error) {
  fail(3, `parse failed: ${error.message}`);
}

const output = gzipSync(db);
await mkdir(dirname(options.out), { recursive: true });
await writeFile(options.out, output);

// Section counts, per the layout in geoipBuild.ts.
const v4At = 8 + db.readUInt8(7) * 2;
const v4 = db.readUInt32BE(v4At);
const v6 = db.readUInt32BE(v4At + 4 + v4 * 9);
console.log(`geoip: ${month} ${v4} v4 / ${v6} v6 ranges, ${output.length} bytes`);
