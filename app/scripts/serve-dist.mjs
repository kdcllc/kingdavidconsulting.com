// Dependency-free static server for app/dist (or `--dir <path>`) mirroring Azure Static Web Apps behavior:
// folder index files, 301 for non-root trailing slash, 404.html with status 404, no SPA fallback.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dirArg = process.argv.indexOf('--dir');
if (dirArg > -1 && (!process.argv[dirArg + 1] || process.argv[dirArg + 1].startsWith('-'))) {
  console.error('Usage: node scripts/serve-dist.mjs [--dir <path>] [--port <number>]');
  process.exit(1);
}
const dist =
  dirArg > -1 ? path.resolve(process.argv[dirArg + 1]) : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const portArg = process.argv.indexOf('--port');
const port = portArg > -1 ? Number(process.argv[portArg + 1]) : 4173;

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

const isFile = async (p) => {
  try {
    return (await stat(p)).isFile();
  } catch {
    return false;
  }
};

const send = async (res, status, file) => {
  const body = await readFile(file);
  res.writeHead(status, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream' });
  res.end(body);
};

const resolveFile = async (pathname) => {
  const target = path.join(dist, pathname);
  if (target !== dist && !target.startsWith(dist + path.sep)) return null;
  if (pathname === '/') return path.join(dist, 'index.html');
  const index = path.join(target, 'index.html');
  if (await isFile(index)) return index;
  if (await isFile(target)) return target;
  return null;
};

createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', 'http://localhost');
    let pathname;
    try {
      pathname = decodeURIComponent(url.pathname);
    } catch {
      pathname = '/__bad__';
    }
    // There is no API here, so pages that call it on load (/api/challenge from the contact and
    // waitlist forms) get a 404 that the browser reports in its console. That is expected; answer
    // it briefly, without the 404 page and without a server log line.
    if (pathname === '/api' || pathname.startsWith('/api/')) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('No API on the static server');
      return;
    }
    if (pathname.length > 1 && pathname.endsWith('/')) {
      res.writeHead(301, { Location: pathname.replace(/\/+$/, '') + url.search });
      res.end();
      return;
    }
    const file = await resolveFile(pathname);
    if (file) return await send(res, 200, file);
    const notFound = path.join(dist, '404.html');
    if (await isFile(notFound)) return await send(res, 404, notFound);
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found');
  } catch (error) {
    // Log details locally; never send error text or stack traces to the client.
    console.error(error);
    if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'text/plain' });
    res.end('Internal server error');
  }
}).listen(port, () => console.log(`serving ${dist} at http://localhost:${port}`));
