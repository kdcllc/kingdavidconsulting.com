// @vitest-environment node
// Gaps from tasks 05 and 07: blog links on the built pages, the OG image build guards and single-stylesheet CSS.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parse } from 'node-html-parser';
import { resolveConfig } from 'vite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { blogPostsByPath } from '../content/blogPosts';
import { render } from '../entry-server';
import { siteRoutes } from './routes';

const appRoot = resolve(import.meta.dirname, '../..');

describe('blog links on service pages (task 05)', () => {
  const services = siteRoutes.filter((r) => r.kind === 'service').map((r) => r.path);

  it.each(services)('%s renders its 1-3 blog posts inside its markup', (path) => {
    const posts = blogPostsByPath[path] ?? [];
    expect(posts.length).toBeGreaterThanOrEqual(1);
    expect(posts.length).toBeLessThanOrEqual(3);
    const links = parse(render(path))
      .querySelectorAll('main a')
      .map((a) => a.getAttribute('href'))
      .filter((href) => href?.startsWith('https://tech.kingdavidconsulting.com/'));
    expect(links).toEqual(posts.map((p) => p.url));
  });
});

describe('og-images build guards (task 07)', () => {
  let root: string;
  const put = (file: string, text: string) => {
    mkdirSync(join(root, file, '..'), { recursive: true });
    writeFileSync(join(root, file), text);
  };
  const run = (title: string, image: string) => {
    put(
      'dist/pricing/index.html',
      `<head><meta property="og:title" content="${title}"><meta property="og:image" content="https://kingdavidconsulting.com${image}"></head>`,
    );
    return spawnSync(process.execPath, [join(root, 'scripts/og-images.mjs')], { encoding: 'utf8' });
  };

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'og-guard-'));
    put('dist/sitemap.xml', '<urlset><url><loc>https://kingdavidconsulting.com/pricing</loc></url></urlset>');
    mkdirSync(join(root, 'scripts'));
    mkdirSync(join(root, 'public/images/logos'), { recursive: true });
    copyFileSync(join(appRoot, 'scripts/og-images.mjs'), join(root, 'scripts/og-images.mjs'));
    copyFileSync(join(appRoot, 'public/images/logos/site-logo-large.png'), join(root, 'public/images/logos/site-logo-large.png'));
    symlinkSync(join(appRoot, 'node_modules'), join(root, 'node_modules'));
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it('writes the image named by a valid head', () => {
    const result = run('Pricing', '/images/og/pricing.png');
    expect(result.status).toBe(0);
    expect(existsSync(join(root, 'dist/images/og/pricing.png'))).toBe(true);
  });

  it.each([
    ['an image outside /images/og/', 'Pricing', '/images/custom.png', 'neither under /images/og/'],
    ['a non-PNG image', 'Pricing', '/images/og/pricing.jpg', 'neither under /images/og/'],
    ['an empty title', ' ', '/images/og/pricing.png', 'empty og:title'],
  ])('fails the build for %s', (_name, title, image, message) => {
    const result = run(title, image);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(message);
  });
});

describe('build CSS (task 07)', () => {
  it('keeps one stylesheet by disabling CSS code splitting', async () => {
    const config = await resolveConfig({ configFile: join(appRoot, 'vite.config.ts'), logLevel: 'silent' }, 'build');
    expect(config.build.cssCodeSplit).toBe(false);
  });
});
