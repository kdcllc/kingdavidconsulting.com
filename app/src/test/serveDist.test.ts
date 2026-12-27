// scripts/serve-dist.mjs serves ../dist, so a copy in a temp directory gets its own tiny site.
import { spawn, type ChildProcess } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const freePort = (): Promise<number> =>
  new Promise((resolve) => {
    const probe = createServer().listen(0, () => {
      const { port } = probe.address() as AddressInfo;
      probe.close(() => resolve(port));
    });
  });

describe('serve-dist.mjs /api requests', () => {
  let root: string;
  let server: ChildProcess;
  let origin: string;

  beforeAll(async () => {
    root = mkdtempSync(path.join(tmpdir(), 'kdc-serve-'));
    for (const dir of ['scripts', 'dist']) mkdirSync(path.join(root, dir));
    copyFileSync(path.resolve(import.meta.dirname, '../../scripts/serve-dist.mjs'), path.join(root, 'scripts/serve-dist.mjs'));
    writeFileSync(path.join(root, 'dist/404.html'), 'site 404 page');
    const port = await freePort();
    origin = `http://localhost:${port}`;
    server = spawn(process.execPath, [path.join(root, 'scripts/serve-dist.mjs'), '--port', String(port)]);
    await new Promise<void>((resolve, reject) => {
      server.stdout!.once('data', () => resolve());
      server.once('exit', (code) => reject(new Error(`server exited: ${code}`)));
    });
  }, 30_000);

  afterAll(() => {
    server.kill();
    rmSync(root, { recursive: true, force: true });
  });

  it.each(['/api', '/api/challenge', '/api/outreach/leads'])('answers %s with a short plain 404', async (url) => {
    const res = await fetch(origin + url);
    expect(res.status).toBe(404);
    expect(res.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(await res.text()).toBe('No API on the static server');
  });

  it('still serves the 404 page for a path that only starts with the letters "api"', async () => {
    const res = await fetch(`${origin}/apix`);
    expect(res.status).toBe(404);
    expect(await res.text()).toBe('site 404 page');
  });
});
