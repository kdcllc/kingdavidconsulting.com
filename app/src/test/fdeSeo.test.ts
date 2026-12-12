import { describe, expect, it } from 'vitest';
import { jsonLdForRoute } from '../site/jsonLd';
import { getRoute, siteRoutes } from '../site/routes';
import { pageTitle } from '../site/head';

type Ld = Record<string, unknown> & { '@type': string | string[] };
const ld = (path: string): Ld[] => jsonLdForRoute(getRoute(path)!) as Ld[];
const ofType = (items: Ld[], type: string): Ld | undefined =>
  items.find((i) => (Array.isArray(i['@type']) ? i['@type'].includes(type) : i['@type'] === type));

describe('forward-deployed engineering (FDE) search wording', () => {
  it('puts forward-deployed in the home title and FDE, businesses and ministries in its description', () => {
    const home = getRoute('/')!;
    expect(pageTitle(home)).toMatch(/Forward-Deployed/);
    expect(home.description).toMatch(/\(FDE\)/);
    expect(home.description).toMatch(/businesses/);
    expect(home.description).toMatch(/ministries/);
  });

  it('names forward-deployed engineering on the services and ministries pages', () => {
    expect(pageTitle(getRoute('/services')!)).toMatch(/FDE/);
    expect(getRoute('/services')!.description).toMatch(/^Forward-deployed engineering for businesses and ministries/);
    expect(getRoute('/for-ministries')!.description).toMatch(/^Forward-deployed/);
    expect(getRoute('/for-ministries')!.description).toMatch(/501\(c\)\(3\)/);
  });

  it('describes the organization and lists forward-deployed engineering in knowsAbout', () => {
    const org = ofType(ld('/'), 'Organization')!;
    expect(org.description).toBe(getRoute('/')!.description);
    expect(org.knowsAbout).toContain('Forward-deployed engineering');
  });

  it('marks every service page as a Service of type forward-deployed engineering with an audience', () => {
    for (const route of siteRoutes.filter((r) => r.kind === 'service')) {
      const svc = ofType(jsonLdForRoute(route) as Ld[], 'Service');
      expect(svc, route.path).toBeDefined();
      expect(svc!.serviceType, route.path).toBe('Forward-deployed engineering');
      expect(svc!.audience, route.path).toBeDefined();
    }
  });

  it('serves clients worldwide in the organization and every service', () => {
    expect(ofType(ld('/'), 'Organization')!.areaServed).toBe('Worldwide');
    for (const route of siteRoutes.filter((r) => r.kind === 'service')) {
      expect(ofType(jsonLdForRoute(route) as Ld[], 'Service')!.areaServed, route.path).toBe('Worldwide');
    }
  });

  it('gives the ministries service the ministries audience only', () => {
    const svc = ofType(ld('/for-ministries'), 'Service')!;
    expect(svc.audience).toEqual({ '@type': 'Audience', audienceType: 'Churches, ministries and faith-based nonprofits' });
  });
});
