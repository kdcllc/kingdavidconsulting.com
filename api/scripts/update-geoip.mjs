/**
 * Builds api/data/geoip-city.bin.gz from DB-IP's "IP to City Lite" CSV (CC BY 4.0).
 * Run `npm --prefix api run build` first.
 *
 * Usage: node api/scripts/update-geoip.mjs [--month YYYY-MM] [--out <file>] [--csv <local file, plain or gzipped>]
 * Exit codes: 0 success, 1 usage or write error, 2 download (or --csv read) failure,
 * 3 parse failure, or gzipped output over the default 40 MiB limit.
 */
import { mkdir, open, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { buildGeoFile } from '../dist/lib/analytics/geoipBuild.js';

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
  const url = `https://download.db-ip.com/free/dbip-city-lite-${month}.csv.gz`;
  const response = await fetch(url, { signal: AbortSignal.timeout(300_000) });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  return Buffer.from(await response.arrayBuffer());
}

let options;
try {
  options = parseArgs({
    options: {
      month: { type: 'string', default: new Date().toISOString().slice(0, 7) },
      out: { type: 'string', default: fileURLToPath(new URL('../data/geoip-city.bin.gz', import.meta.url)) },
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
    const file = await open(options.csv);
    if (!(await file.stat()).isFile()) throw new Error(`${options.csv} is not a file`);
    source = file.createReadStream();
  } else {
    let data = await download(month);
    if (!data) {
      month = previousMonth(month);
      data = await download(month);
    }
    if (!data) throw new Error(`no file published for ${options.month} or ${month}`);
    source = Readable.from([data]);
  }
} catch (error) {
  fail(2, `${options.csv ? 'read' : 'download'} failed: ${error.message}`);
}

let built;
try {
  built = await buildGeoFile(source);
} catch (error) {
  fail(3, `build failed: ${error.message}`);
}

try {
  await mkdir(dirname(options.out), { recursive: true });
  await writeFile(options.out, built.gz);
} catch (error) {
  fail(1, `write failed: ${error.message}`);
}
console.log(`geoip: ${month} ${built.ranges} ranges, ${built.locations} locations, ${built.gz.length} bytes`);
