// scripts/prerender.mjs resolves every path from its own location, so a copy in a temp
// directory with a stub entry server exercises the failure path without touching app/.
import { spawnSync, type SpawnSyncReturns } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { assertTemplate, composePage, llmsFullText, renderTitle, routeHtmlFile } from '../../scripts/prerender-lib.mjs';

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
    copyFileSync(path.join(appRoot, 'scripts/prerender-lib.mjs'), path.join(root, 'scripts/prerender-lib.mjs'));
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

describe('prerender-lib', () => {
  it('renderTitle decodes the escaped entities, &amp; last', () => {
    expect(renderTitle('<title>&lt;a&gt; &quot;b&quot; &#39;c&#39; &amp; &amp;lt;</title>')).toBe(`<a> "b" 'c' & &lt;`);
  });

  it('renderTitle throws when the head has no title', () => {
    expect(() => renderTitle('<meta charset="utf-8">')).toThrow(new Error('rendered head has no <title>'));
  });

  it('composePage replaces a multi-line head block and keeps $ sequences literal', () => {
    const template = '<head>\n<!--head:start-->\n<title>old</title>\n<meta>\n<!--head:end-->\n</head><div id="root"></div>';
    expect(composePage(template, '<title>$& $1</title>', '<p>$& $1 $$</p>')).toBe(
      '<head>\n<!--head:start-->\n<title>$& $1</title>\n<!--head:end-->\n</head><div id="root"><p>$& $1 $$</p></div>',
    );
  });

  it('assertTemplate accepts a complete template', () => {
    expect(() => assertTemplate(TEMPLATE)).not.toThrow();
  });

  it.each(['<!--head:start-->', '<!--head:end-->', '<div id="root"></div>'])('assertTemplate fails without %s', (part) => {
    expect(TEMPLATE).toContain(part);
    expect(() => assertTemplate(TEMPLATE.replace(part, ''))).toThrow(
      new Error('dist/index.html is missing the head markers or the empty #root container'),
    );
  });

  it('routeHtmlFile maps / and nested paths to index.html files', () => {
    expect(routeHtmlFile('dist', '/')).toBe(path.join('dist', 'index.html'));
    expect(routeHtmlFile('dist', '/services')).toBe(path.join('dist', 'services', 'index.html'));
    expect(routeHtmlFile('dist', '/a/b')).toBe(path.join('dist', 'a', 'b', 'index.html'));
  });

  it.each([
    [[], 'H\n\n---\n\n'],
    [['one'], 'H\n\n---\n\none'],
    [['one', 'two', 'three'], 'H\n\n---\n\none\n---\n\ntwo\n---\n\nthree'],
  ])('llmsFullText joins %j', (docs, expected) => {
    expect(llmsFullText('H\n', docs)).toBe(expected);
  });
});
