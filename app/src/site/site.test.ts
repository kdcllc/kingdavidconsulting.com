import { describe, expect, it } from 'vitest';
import { faqsByPath } from '../content/faqs';
import { pageTitle, renderHeadTags } from './head';
import { renderSitemapXml } from './sitemap';
import {
  CONTACT_STATUS_ROUTES,
  NOT_FOUND_ROUTE,
  SITE_NAME,
  TITLE_BRAND,
  SITE_ORIGIN,
  SITE_SHORT_NAME,
  absoluteUrl,
  getRoute,
  siteRoutes,
} from './routes';
import { OPEN_SOURCE_REPOS } from '../content/openSource';
import type { SiteRoute } from './types';
import { defined } from '../test/defined';

const parseHead = (route: SiteRoute): Document =>
  new DOMParser().parseFromString(`<html><head>${renderHeadTags(route)}</head><body></body></html>`, 'text/html');

const jsonLdTypes = (doc: Document): string[] =>
  Array.from(doc.querySelectorAll('script[type="application/ld+json"]')).flatMap((el) => {
    const type = (JSON.parse(el.textContent ?? '{}') as { '@type': string | string[] })['@type'];
    return Array.isArray(type) ? type : [type];
  });

const expectedTypes = (route: SiteRoute): string[] => {
  const types = ['WebSite', 'Organization'];
  if (route.path === '/about') types.push('AboutPage');
  else if (route.path === '/contact') types.push('ContactPage');
  else types.push('WebPage');
  if (route.kind === 'service') types.push('Service');
  if ((faqsByPath[route.path]?.length ?? 0) >= 1) types.push('FAQPage');
  if (route.path !== '/') types.push('BreadcrumbList');
  if (route.path === '/pricing') types.push('OfferCatalog');
  if (route.path === '/work') types.push(...OPEN_SOURCE_REPOS.map(() => 'SoftwareSourceCode'));
  if (route.path === '/agent-kit') types.push('SoftwareSourceCode');
  return types;
};

describe('SITE_SHORT_NAME', () => {
  it('is the PWA short name', () => {
    expect(SITE_SHORT_NAME).toBe('KDCLLC');
  });
});

describe('absoluteUrl', () => {
  it('formats root with trailing slash and other paths without', () => {
    expect(absoluteUrl('/')).toBe('https://kingdavidconsulting.com/');
    expect(absoluteUrl('/about')).toBe('https://kingdavidconsulting.com/about');
    expect(absoluteUrl('/about/')).toBe('https://kingdavidconsulting.com/about');
    expect(absoluteUrl('/about').startsWith(SITE_ORIGIN)).toBe(true);
  });
});

describe('getRoute', () => {
  it('finds routes by path and tolerates exactly one trailing slash', () => {
    expect(getRoute('/about')?.path).toBe('/about');
    expect(getRoute('/about/')?.path).toBe('/about');
    expect(getRoute('/')?.path).toBe('/');
  });
  it('returns undefined for unknown, double-slash and retired paths', () => {
    expect(getRoute('/nope')).toBeUndefined();
    expect(getRoute('/about//')).toBeUndefined();
    expect(getRoute('/contact/thank-you')).toBeUndefined();
    expect(getRoute('/contact/error')).toBeUndefined();
  });
});

describe('route titles', () => {
  it('has one route per registry entry with distinct page titles', () => {
    expect(siteRoutes).toHaveLength(19);
    const titles = siteRoutes.map(pageTitle);
    expect(new Set(titles).size).toBe(titles.length);
  });
  it('appends the title brand only when the title has no pipe', () => {
    expect(pageTitle({ ...defined(siteRoutes[1]), title: 'Plain' })).toBe(`Plain | ${TITLE_BRAND}`);
    expect(pageTitle({ ...defined(siteRoutes[1]), title: 'A | B' })).toBe('A | B');
  });
});

describe.each(siteRoutes.map((r) => [r.path, r] as const))('head tags for %s', (_path, route) => {
  const doc = parseHead(route);

  it('has exactly one title equal to pageTitle', () => {
    expect(doc.querySelectorAll('title')).toHaveLength(1);
    expect(doc.querySelector('title')?.textContent).toBe(pageTitle(route));
  });

  it('has exactly one canonical link element with the absolute URL', () => {
    const canon = doc.querySelectorAll('link[rel="canonical"]');
    expect(canon).toHaveLength(1);
    expect(defined(canon[0]).getAttribute('href')).toBe(absoluteUrl(route.path));
  });

  it('has description, og and robots meta', () => {
    expect(doc.querySelector('meta[name="description"]')?.getAttribute('content')).toBe(route.description);
    expect(doc.querySelector('meta[property="og:title"]')?.getAttribute('content')).toBe(route.ogTitle ?? route.title);
    expect(doc.querySelector('meta[property="og:description"]')?.getAttribute('content')).toBe(route.ogDescription ?? route.description);
    expect(doc.querySelector('meta[property="og:url"]')?.getAttribute('content')).toBe(absoluteUrl(route.path));
    expect(doc.querySelector('meta[property="og:type"]')?.getAttribute('content')).toBe('website');
    expect(doc.querySelector('meta[property="og:image"]')?.getAttribute('content')).toMatch(
      /^https:\/\/kingdavidconsulting\.com\/.+\.png$/,
    );
    expect(doc.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe(
      'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1',
    );
  });

  it('has og:site_name, og:locale, image size and twitter mirrors of og', () => {
    const c = (sel: string) => doc.querySelector(sel)?.getAttribute('content');
    expect(c('meta[property="og:site_name"]')).toBe(SITE_NAME);
    expect(c('meta[property="og:locale"]')).toBe('en_US');
    expect(c('meta[property="og:image:width"]')).toBe('1200');
    expect(c('meta[property="og:image:height"]')).toBe('630');
    expect(c('meta[name="twitter:title"]')).toBe(c('meta[property="og:title"]'));
    expect(c('meta[name="twitter:description"]')).toBe(c('meta[property="og:description"]'));
    expect(c('meta[name="twitter:image"]')).toBe(c('meta[property="og:image"]'));
  });

  it('links the markdown alternate', () => {
    const alt = doc.querySelector('link[rel="alternate"][type="text/markdown"]');
    expect(alt?.getAttribute('href')).toBe(route.markdownPath);
  });

  it('emits the JSON-LD types expected for its kind', () => {
    expect(jsonLdTypes(doc).sort()).toEqual(expectedTypes(route).sort());
  });
});

describe('JSON-LD specifics', () => {
  it('emits FAQPage only for routes with FAQs', () => {
    const withFaq = siteRoutes.filter((r) => faqsByPath[r.path]?.length);
    expect(withFaq.length).toBeGreaterThan(0);
    for (const r of siteRoutes) {
      expect(jsonLdTypes(parseHead(r)).includes('FAQPage')).toBe(withFaq.includes(r));
    }
  });
  it('escapes "<" inside JSON-LD so it cannot close the script', () => {
    const html = renderHeadTags(defined(siteRoutes[0]));
    const bodies = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g) ?? [];
    expect(bodies.length).toBeGreaterThan(0);
    for (const b of bodies) expect(b.slice(b.indexOf('>') + 1, -'</script>'.length)).not.toContain('<');
  });
});

describe('NOT_FOUND_ROUTE', () => {
  const doc = parseHead(NOT_FOUND_ROUTE);
  it('is noindex with no markdown alternate or JSON-LD', () => {
    expect(NOT_FOUND_ROUTE.noindex).toBe(true);
    expect(doc.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex, follow');
    expect(doc.querySelector('link[rel="alternate"][type="text/markdown"]')).toBeNull();
    expect(doc.querySelector('link[rel="canonical"]')).toBeNull();
    expect(doc.querySelector('meta[property="og:url"]')).toBeNull();
    expect(jsonLdTypes(doc)).toEqual([]);
  });
  it('is not part of siteRoutes and is not resolvable via getRoute', () => {
    expect(siteRoutes).not.toContain(NOT_FOUND_ROUTE);
    expect(getRoute('/404')).toBeUndefined();
    expect(doc.querySelector('title')?.textContent).toBe(pageTitle(NOT_FOUND_ROUTE));
  });
});

describe('CONTACT_STATUS_ROUTES', () => {
  it('holds the noindex thank-you and error routes outside siteRoutes and the sitemap', () => {
    expect(CONTACT_STATUS_ROUTES.map((r) => r.path)).toEqual(['/contact/thank-you', '/contact/error']);
    const sitemap = renderSitemapXml(siteRoutes);
    for (const r of CONTACT_STATUS_ROUTES) {
      expect(r.noindex).toBe(true);
      expect(r.kind).toBe('contact');
      expect(r.description.length).toBeGreaterThanOrEqual(50);
      expect(r.description.length).toBeLessThanOrEqual(160);
      expect(siteRoutes.map((s) => s.path)).not.toContain(r.path);
      expect(sitemap).not.toContain(absoluteUrl(r.path));
      const doc = parseHead(r);
      expect(doc.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex, follow');
      expect(doc.querySelector('link[rel="canonical"]')).toBeNull();
    }
  });
  it('does not mention booking in the /contact description', () => {
    expect(getRoute('/contact')!.description).not.toMatch(/book/i);
  });
});
