// scripts/prerender.mjs resolves every path from its own location, so a copy in a temp
// directory with a stub entry server exercises the failure path without touching app/.
import { spawnSync, type SpawnSyncReturns } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const appRoot = path.resolve(import.meta.dirname, '../..');
const TEMPLATE = '<head><!--head:start--><!--head:end--></head><body><div id="root"></div></body>';
const STUB = `
export const siteRoutes = [{ path: '/broken', markdownPath: 'broken.md', description: 'd' }];
export const CONTACT_STATUS_ROUTES = [];
export function render(route: string): string {
  throw new Error('boom at ' + route);
}
`;

describe('prerender.mjs with a route that fails to render', () => {
  let root: string;
  let run: SpawnSyncReturns<string>;

  beforeAll(() => {
    root = mkdtempSync(path.join(tmpdir(), 'kdc-prerender-'));
    for (const dir of ['scripts', 'src', 'dist']) mkdirSync(path.join(root, dir));
    copyFileSync(path.join(appRoot, 'scripts/prerender.mjs'), path.join(root, 'scripts/prerender.mjs'));
    symlinkSync(path.join(appRoot, 'node_modules'), path.join(root, 'node_modules'), 'junction');
    writeFileSync(path.join(root, 'package.json'), '{"type":"module"}');
    writeFileSync(path.join(root, 'src/entry-server.tsx'), STUB);
    writeFileSync(path.join(root, 'dist/index.html'), TEMPLATE);
    run = spawnSync(process.execPath, [path.join(root, 'scripts/prerender.mjs')], { cwd: root, encoding: 'utf8', timeout: 60_000 });
  }, 90_000);

  afterAll(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it('exits non-zero and names the route', () => {
    expect(run.stderr).toContain('prerender: route /broken failed to render: boom at /broken');
    expect(run.status).toBe(1);
  });

  it('removes dist-ssr and leaves the template unwritten', () => {
    expect(run.stderr).toContain('failed to render'); // the bundle was built and loaded
    expect(existsSync(path.join(root, 'dist-ssr'))).toBe(false);
    expect(readFileSync(path.join(root, 'dist/index.html'), 'utf8')).toBe(TEMPLATE);
  });
});
