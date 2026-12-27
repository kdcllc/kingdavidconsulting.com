import { describe, expect, it } from 'vitest';
import { offers } from '../content/offers';
import { defined } from '../test/defined';
import { jsonLdForRoute, parseStartingPrice } from './jsonLd';
import { ADMIN_ROUTE, CONTACT_STATUS_ROUTES, NOT_FOUND_ROUTE, SITE_NAME, getRoute, siteRoutes } from './routes';
import type { SiteRoute } from './types';

const ORIGIN = 'https://kingdavidconsulting.com';
const ORG_ID = `${ORIGIN}/#organization`;
const WEBSITE_ID = `${ORIGIN}/#website`;

type Node = Record<string, unknown> & { '@context': string; '@type': string | string[]; '@id'?: string };

const nodes = (route: SiteRoute): Node[] => jsonLdForRoute(route) as Node[];
const ofType = (route: SiteRoute, type: string): Node =>
  defined(nodes(route).find((n) => (Array.isArray(n['@type']) ? n['@type'].includes(type) : n['@type'] === type)));
const byPath = (path: string): SiteRoute => defined(getRoute(path));
const pageUrl = (path: string) => (path === '/' ? `${ORIGIN}/` : `${ORIGIN}${path}`);
const pageType = (path: string) => (path === '/about' ? 'AboutPage' : path === '/contact' ? 'ContactPage' : 'WebPage');

/** Every object whose only key is `@id`, at any depth. */
const references = (value: unknown): string[] => {
  if (Array.isArray(value)) return value.flatMap(references);
  if (typeof value !== 'object' || value === null) return [];
  const keys = Object.keys(value);
  if (keys.length === 1 && keys[0] === '@id') return [(value as { '@id': string })['@id']];
  return Object.values(value).flatMap(references);
};

describe.each(siteRoutes.map((r) => [r.path, r] as const))('JSON-LD for %s', (path, route) => {
  const url = pageUrl(path);

  it('has one Organization with sameAs and a ContactPoint', () => {
    const org = ofType(route, 'Organization');
    expect(org['@id']).toBe(ORG_ID);
    expect(org['@type']).toBe('Organization');
    expect(org.sameAs).toEqual(['https://github.com/kdcllc']);
    expect(org.contactPoint).toEqual([
      {
        '@type': 'ContactPoint',
        contactType: 'sales',
        url: `${ORIGIN}/contact`,
        availableLanguage: ['English'],
        areaServed: 'Worldwide',
      },
    ]);
    expect(org.logo).toEqual({
      '@type': 'ImageObject',
      url: `${ORIGIN}/images/logos/site-logo-large.png`,
      width: 823,
      height: 543,
    });
  });

  it('has a WebSite published by the Organization', () => {
    expect(ofType(route, 'WebSite')).toMatchObject({
      '@id': WEBSITE_ID,
      url: `${ORIGIN}/`,
      inLanguage: 'en-US',
      publisher: { '@id': ORG_ID },
    });
  });

  it('names the Organization and WebSite after the site', () => {
    expect(ofType(route, 'Organization')).toMatchObject({ name: SITE_NAME, url: 'https://kingdavidconsulting.com/' });
    expect(ofType(route, 'WebSite').name).toBe(SITE_NAME);
  });

  it('has a WebPage dated with route.updated', () => {
    const page = ofType(route, pageType(path));
    expect(route.updated).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(page.dateModified).toBe(route.updated);
    expect(page).toMatchObject({
      '@id': `${url}#webpage`,
      url,
      name: route.ogTitle ?? route.title,
      description: route.description,
      inLanguage: 'en-US',
      isPartOf: { '@id': WEBSITE_ID },
      publisher: { '@id': ORG_ID },
      primaryImageOfPage: { '@type': 'ImageObject', url: `${ORIGIN}/images/og-default.png`, width: 1200, height: 630 },
    });
    expect(page.breadcrumb).toEqual(path === '/' ? undefined : { '@id': `${url}#breadcrumb` });
    expect(page.about).toEqual(path === '/' || path === '/about' ? { '@id': ORG_ID } : undefined);
    expect(page.mainEntity).toEqual(route.kind === 'service' ? { '@id': `${url}#service` } : undefined);
  });

  it('gives each node its own context and a unique, stable @id', () => {
    const all = nodes(route);
    const allowed = [ORG_ID, WEBSITE_ID, `${url}#webpage`, `${url}#breadcrumb`, `${url}#service`, `${url}#faq`];
    if (path === '/pricing') allowed.push(`${ORIGIN}/pricing#offers`);
    for (const node of all) {
      expect(node['@context']).toBe('https://schema.org');
      expect(allowed).toContain(node['@id']);
    }
    expect(new Set(all.map((n) => n['@id'])).size).toBe(all.length);
  });

  it('resolves every @id reference on the same page', () => {
    const ids = nodes(route).map((n) => n['@id']);
    const refs = references(nodes(route));
    expect(refs.length).toBeGreaterThan(0);
    expect(ids).toEqual(expect.arrayContaining([ORG_ID, WEBSITE_ID]));
    for (const id of refs) expect(ids).toContain(id);
  });

  it('serializes without a closing-tag sequence', () => {
    for (const node of nodes(route)) expect(JSON.stringify(node)).not.toContain('</');
  });
});

describe('page types and service references', () => {
  it('marks /about as AboutPage and /contact as ContactPage', () => {
    expect(ofType(byPath('/about'), 'AboutPage')['@id']).toBe(`${ORIGIN}/about#webpage`);
    expect(ofType(byPath('/contact'), 'ContactPage')['@id']).toBe(`${ORIGIN}/contact#webpage`);
  });

  it('points every Service provider at the Organization', () => {
    const services = siteRoutes.filter((r) => r.kind === 'service');
    expect(services.length).toBeGreaterThan(0);
    for (const route of services) expect(ofType(route, 'Service').provider, route.path).toEqual({ '@id': ORG_ID });
  });

  it('names the WebPage from ogTitle when it is set', () => {
    const route = { ...byPath('/about'), ogTitle: 'Synthetic OG Title' };
    expect(route.title).not.toBe(route.ogTitle);
    expect(ofType(route, 'AboutPage').name).toBe('Synthetic OG Title');
  });

  it('emits nothing for noindex routes', () => {
    for (const route of [NOT_FOUND_ROUTE, ADMIN_ROUTE, ...CONTACT_STATUS_ROUTES]) {
      expect(route.noindex).toBe(true);
      expect(jsonLdForRoute(route), route.path).toEqual([]);
    }
    expect(jsonLdForRoute({ ...byPath('/pricing'), noindex: true })).toEqual([]);
  });
});

describe('OfferCatalog', () => {
  const expected = [
    { minPrice: 4500 },
    { minPrice: 5000 },
    { minPrice: 3500 },
    { minPrice: 15000 },
    { minPrice: 12000, unitText: 'MONTH', unitCode: 'MON' },
    { minPrice: 3000, unitText: 'MONTH', unitCode: 'MON' },
  ];

  it('is emitted only on /pricing', () => {
    const withCatalog = siteRoutes.filter((r) => nodes(r).some((n) => n['@type'] === 'OfferCatalog'));
    expect(withCatalog.map((r) => r.path)).toEqual(['/pricing']);
  });

  it('lists one priced Offer per entry of offers, in order', () => {
    const catalog = ofType(byPath('/pricing'), 'OfferCatalog');
    expect(catalog).toMatchObject({ '@id': `${ORIGIN}/pricing#offers`, name: 'Engagements' });
    expect(catalog).not.toHaveProperty('provider');
    expect(offers).toHaveLength(expected.length);
    expect(catalog.itemListElement).toStrictEqual(
      offers.map((offer, index) => ({
        '@type': 'Offer',
        name: offer.name,
        description: offer.summary,
        url: `${ORIGIN}/pricing`,
        priceCurrency: 'USD',
        seller: { '@id': ORG_ID },
        priceSpecification: { '@type': 'UnitPriceSpecification', priceCurrency: 'USD', ...expected[index] },
      })),
    );
  });

  it('parses a price only from the start of the string', () => {
    expect(parseStartingPrice({ name: 'Odd Offer', startingPrice: 'from $4,500' }).minPrice).toBe(4500);
    expect(() => parseStartingPrice({ name: 'Odd Offer', startingPrice: 'Call us from $4,500' })).toThrow(/Odd Offer/);
  });

  it.each(['$4,500', 'from 4,500', 'from $', 'from $4,500/year', 'from $4,500 or more', 'from $45,00', 'Contact us'])(
    'throws, naming the offer, on the price %j',
    (startingPrice) => {
      expect(() => parseStartingPrice({ name: 'Odd Offer', startingPrice })).toThrow(/Odd Offer/);
    },
  );
});
