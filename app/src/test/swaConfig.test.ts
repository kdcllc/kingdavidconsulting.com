// @vitest-environment node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// Guards staticwebapp.config.json (copied into app/dist by app/vite.config.ts):
// /admin, /admin/* and /api/outreach/* are reachable only with the `admin` role,
// signed-out visitors are sent to Microsoft sign-in, the GitHub and X (twitter)
// login providers are blocked, and admin responses are noindex/no-store.

interface SwaRoute {
  route: string;
  allowedRoles?: string[];
  headers?: Record<string, string>;
  statusCode?: number;
  redirect?: string;
  rewrite?: string;
}

interface SwaConfig {
  routes: SwaRoute[];
  responseOverrides: Record<string, { redirect?: string; rewrite?: string; statusCode?: number }>;
  globalHeaders: Record<string, string>;
  platform: { apiRuntime: string };
  trailingSlash: string;
  navigationFallback?: unknown;
}

const configPath = resolve(import.meta.dirname, '../../../staticwebapp.config.json');
const config = JSON.parse(readFileSync(configPath, 'utf8')) as SwaConfig;

const indexOf = (route: string) => config.routes.findIndex((r) => r.route === route);
const find = (route: string) => config.routes.find((r) => r.route === route);

const ADMIN_ROUTES = ['/api/outreach/*', '/admin', '/admin/*'];

describe('staticwebapp.config.json admin protection', () => {
  it.each(ADMIN_ROUTES)('%s requires the admin role only', (route) => {
    const r = find(route);
    expect(r, `${route} route missing`).toBeDefined();
    expect(r?.allowedRoles).toEqual(['admin']);
  });

  it.each(ADMIN_ROUTES)('%s is no-store and noindex', (route) => {
    expect(find(route)?.headers).toEqual({
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
    });
  });

  it.each(ADMIN_ROUTES)('%s appears once and before the /api/* route', (route) => {
    expect(config.routes.filter((r) => r.route === route)).toHaveLength(1);
    const api = indexOf('/api/*');
    expect(api).toBeGreaterThanOrEqual(0);
    expect(indexOf(route)).toBeLessThan(api);
  });

  it('no other route grants or restricts roles', () => {
    const withRoles = config.routes.filter((r) => r.allowedRoles !== undefined).map((r) => r.route);
    expect(withRoles.sort()).toEqual([...ADMIN_ROUTES].sort());
  });

  it.each(['/.auth/login/github', '/.auth/login/twitter'])('%s is blocked with 404', (route) => {
    expect(find(route)).toEqual({ route, statusCode: 404 });
  });

  it('redirects 401 to Microsoft sign-in, returning to /admin', () => {
    expect(config.responseOverrides['401']).toEqual({
      redirect: '/.auth/login/aad?post_login_redirect_uri=/admin',
      statusCode: 302,
    });
  });

  it('keeps the platform default for 403 and the existing 404 override', () => {
    expect(config.responseOverrides['403']).toBeUndefined();
    expect(config.responseOverrides['404']).toEqual({ rewrite: '/404.html', statusCode: 404 });
    expect(Object.keys(config.responseOverrides).sort()).toEqual(['401', '404']);
  });
});

describe('staticwebapp.config.json public behavior unchanged', () => {
  it('keeps the /api/* route as no-store only', () => {
    expect(find('/api/*')).toEqual({ route: '/api/*', headers: { 'Cache-Control': 'no-store' } });
  });

  it('keeps the caching headers and no longer enforces a CSP (Report-Only lives in securityHeaders.test.ts)', () => {
    expect(config.globalHeaders.Vary).toBe('Accept,Accept-Encoding');
    expect(config.globalHeaders['Cache-Control']).toBe('public, max-age=3600');
    expect(config.globalHeaders['content-security-policy']).toBeUndefined();
  });

  it('keeps platform, trailingSlash and no navigationFallback', () => {
    expect(config.platform).toEqual({ apiRuntime: 'node:22' });
    expect(config.trailingSlash).toBe('never');
    expect(config.navigationFallback).toBeUndefined();
  });

  it('redirects the waitlist aliases to the Agent Kit page with 301', () => {
    expect(find('/waitlist')).toEqual({ route: '/waitlist', redirect: '/agent-kit', statusCode: 301 });
    expect(find('/waitlist.md')).toEqual({ route: '/waitlist.md', redirect: '/agent-kit.md', statusCode: 301 });
  });

  it('keeps the public rewrites and redirects', () => {
    expect(find('/sitemap')).toEqual({ route: '/sitemap', rewrite: '/sitemap.json', headers: { 'X-Robots-Tag': 'noindex' } });
    expect(find('/info')).toEqual({ route: '/info', rewrite: '/info.json', headers: { 'X-Robots-Tag': 'noindex' } });
    expect(find('/case-studies')).toEqual({ route: '/case-studies', redirect: '/work', statusCode: 301 });
    const blogRedirects = config.routes.filter((r) => r.route.startsWith('/blog/'));
    expect(blogRedirects).toHaveLength(27);
    for (const r of blogRedirects) {
      expect(r.statusCode).toBe(301);
      expect(r.redirect).toMatch(/^https:\/\/moedim\.dev\/posts\//);
    }
  });
});

describe('staticwebapp.config.json Claude connector sign-in', () => {
  it('serves the OAuth metadata from its JSON file, readable from any origin', () => {
    expect(find('/.well-known/oauth-authorization-server')).toEqual({
      route: '/.well-known/oauth-authorization-server',
      rewrite: '/.well-known/oauth-authorization-server.json',
      headers: { 'Access-Control-Allow-Origin': '*' },
    });
    const file = resolve(import.meta.dirname, '../../public/.well-known/oauth-authorization-server.json');
    const metadata = JSON.parse(readFileSync(file, 'utf8')) as { issuer: string; authorization_endpoint: string };
    expect(metadata.issuer).toBe('https://kingdavidconsulting.com');
    expect(metadata.authorization_endpoint).toBe('https://kingdavidconsulting.com/api/oauth/authorize');
  });

  it('keeps /api/oauth/* anonymous (the handler checks the admin role), no-store and noindex, before /api/*', () => {
    const r = find('/api/oauth/*');
    expect(r).toEqual({ route: '/api/oauth/*', headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' } });
    expect(indexOf('/api/oauth/*')).toBeLessThan(indexOf('/api/*'));
  });
});

describe('staticwebapp.config.json crawl header routes', () => {
  // Routes added for markdown canonicals and noindex discovery files (see src/site/crawlConfig.test.ts).
  const headerOnly = config.routes.filter(
    (r) => !r.rewrite && (r.headers?.Link !== undefined || r.headers?.['X-Robots-Tag'] === 'noindex'),
  );

  it('only adds headers: no roles, redirects, rewrites or status codes', () => {
    expect(headerOnly.length).toBeGreaterThan(0);
    for (const r of headerOnly) {
      expect(Object.keys(r).sort()).toEqual(['headers', 'route']);
    }
  });

  it('never covers admin, API, auth, connector or redirected paths', () => {
    const behavior = new Set(config.routes.filter((r) => r.allowedRoles || r.redirect || r.rewrite || r.statusCode).map((r) => r.route));
    for (const { route } of headerOnly) {
      expect(route).not.toMatch(/^\/(admin|api|\.auth|\.well-known)\b|\*/);
      expect(behavior.has(route), route).toBe(false);
    }
  });

  it.each(['/case-studies.md', '/projects.md', '/clients.md'])('%s still redirects to /work.md with 301', (route) => {
    expect(config.routes.filter((r) => r.route === route)).toEqual([{ route, redirect: '/work.md', statusCode: 301 }]);
  });
});
