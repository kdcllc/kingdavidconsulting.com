import { faqsByPath } from '../content/faqs';
import { offers, type Offer } from '../content/offers';
import { SITE_NAME, SITE_ORIGIN, absoluteUrl, siteRoutes } from './routes';
import type { Faq, SiteRoute } from './types';

const CONTEXT = 'https://schema.org';
const ORG_ID = `${SITE_ORIGIN}/#organization`;
const WEBSITE_ID = `${SITE_ORIGIN}/#website`;
const LOGO_URL = `${SITE_ORIGIN}/images/logos/site-logo-large.png`;
// Same image as head.ts's og:image; not imported because head.ts imports this module.
const PAGE_IMAGE_URL = `${SITE_ORIGIN}/images/og-default.png`;
const GITHUB_URL = 'https://github.com/kdcllc';
const LANGUAGE = 'en-US';
const SERVICE_TYPE = 'Forward-deployed engineering';
// We take clients anywhere in the world (owner decision, 2026-12-12).
const AREA_SERVED = 'Worldwide';
const MINISTRY_PATH = '/for-ministries';
const PRICING_PATH = '/pricing';

const BUSINESS_AUDIENCE = { '@type': 'BusinessAudience', audienceType: 'Businesses on Azure and Microsoft 365' };
const MINISTRY_AUDIENCE = { '@type': 'Audience', audienceType: 'Churches, ministries and faith-based nonprofits' };

const ref = (id: string) => ({ '@id': id });
const pageId = (route: SiteRoute, fragment: 'webpage' | 'breadcrumb' | 'service' | 'faq') => `${absoluteUrl(route.path)}#${fragment}`;

const homeDescription = (): string | undefined => siteRoutes.find((r) => r.path === '/')?.description;

const organizationJsonLd = () => ({
  '@context': CONTEXT,
  '@type': ['Organization', 'ProfessionalService'],
  '@id': ORG_ID,
  name: SITE_NAME,
  url: `${SITE_ORIGIN}/`,
  logo: { '@type': 'ImageObject', url: LOGO_URL, width: 823, height: 543 },
  description: homeDescription(),
  areaServed: AREA_SERVED,
  sameAs: [GITHUB_URL],
  contactPoint: [
    {
      '@type': 'ContactPoint',
      contactType: 'sales',
      url: absoluteUrl('/contact'),
      availableLanguage: ['English'],
      areaServed: AREA_SERVED,
    },
  ],
  knowsAbout: [
    'Forward-deployed engineering',
    'AI strategy',
    'Agentic AI',
    'Microsoft Azure',
    '.NET modernization',
    'Microsoft Copilot',
    'Azure cost optimization',
    'Python',
    'Rust',
    'TypeScript',
  ],
});

const websiteJsonLd = () => ({
  '@context': CONTEXT,
  '@type': 'WebSite',
  '@id': WEBSITE_ID,
  name: SITE_NAME,
  url: `${SITE_ORIGIN}/`,
  inLanguage: LANGUAGE,
  publisher: ref(ORG_ID),
});

const webPageType = (path: string): string => {
  if (path === '/about') return 'AboutPage';
  if (path === '/contact') return 'ContactPage';
  return 'WebPage';
};

const webPageJsonLd = (route: SiteRoute) => ({
  '@context': CONTEXT,
  '@type': webPageType(route.path),
  '@id': pageId(route, 'webpage'),
  url: absoluteUrl(route.path),
  name: route.ogTitle ?? route.title,
  description: route.description,
  inLanguage: LANGUAGE,
  isPartOf: ref(WEBSITE_ID),
  publisher: ref(ORG_ID),
  dateModified: route.updated,
  primaryImageOfPage: { '@type': 'ImageObject', url: PAGE_IMAGE_URL, width: 1200, height: 630 },
  ...(route.path !== '/' && { breadcrumb: ref(pageId(route, 'breadcrumb')) }),
  ...((route.path === '/' || route.path === '/about') && { about: ref(ORG_ID) }),
  ...(route.kind === 'service' && { mainEntity: ref(pageId(route, 'service')) }),
});

// Service (not ProfessionalService): each page describes one offering of the one business,
// and only Service carries serviceType and audience.
const serviceJsonLd = (route: SiteRoute) => ({
  '@context': CONTEXT,
  '@type': 'Service',
  '@id': pageId(route, 'service'),
  name: route.serviceName ?? route.title,
  serviceType: SERVICE_TYPE,
  description: route.description,
  url: absoluteUrl(route.path),
  areaServed: AREA_SERVED,
  audience: route.path === MINISTRY_PATH ? MINISTRY_AUDIENCE : [BUSINESS_AUDIENCE, MINISTRY_AUDIENCE],
  provider: ref(ORG_ID),
});

const faqJsonLd = (route: SiteRoute, faqs: Faq[]) => ({
  '@context': CONTEXT,
  '@type': 'FAQPage',
  '@id': pageId(route, 'faq'),
  name: route.serviceName ?? route.title,
  mainEntity: faqs.map((faq) => ({
    '@type': 'Question',
    name: faq.question,
    acceptedAnswer: { '@type': 'Answer', text: faq.answer },
  })),
});

const breadcrumbJsonLd = (route: SiteRoute) => {
  const items = [{ name: 'Home', url: absoluteUrl('/') }];
  if (route.path !== '/') items.push({ name: route.breadcrumb, url: absoluteUrl(route.path) });
  return {
    '@context': CONTEXT,
    '@type': 'BreadcrumbList',
    '@id': pageId(route, 'breadcrumb'),
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
};

/** Parses `from $4,500` or `from $12,000/month`; throws, naming the offer, on anything else. */
export const parseStartingPrice = ({ name, startingPrice }: Pick<Offer, 'name' | 'startingPrice'>) => {
  const match = /^from \$(\d{1,3}(?:,\d{3})*)(\/month)?$/.exec(startingPrice);
  if (!match?.[1]) throw new Error(`jsonLd: cannot parse startingPrice "${startingPrice}" of offer "${name}"`);
  return { minPrice: Number(match[1].replaceAll(',', '')), monthly: match[2] !== undefined };
};

const offerJsonLd = (offer: Offer) => {
  const { minPrice, monthly } = parseStartingPrice(offer);
  return {
    '@type': 'Offer',
    name: offer.name,
    description: offer.summary,
    url: absoluteUrl(PRICING_PATH),
    priceCurrency: 'USD',
    seller: ref(ORG_ID),
    priceSpecification: {
      '@type': 'UnitPriceSpecification',
      minPrice,
      priceCurrency: 'USD',
      ...(monthly && { unitText: 'MONTH' }),
    },
  };
};

const offerCatalogJsonLd = () => ({
  '@context': CONTEXT,
  '@type': 'OfferCatalog',
  '@id': `${absoluteUrl(PRICING_PATH)}#offers`,
  name: 'Engagements',
  itemListElement: offers.map(offerJsonLd),
});

export const jsonLdForRoute = (route: SiteRoute): object[] => {
  if (route.noindex) return [];
  const out: object[] = [websiteJsonLd(), organizationJsonLd(), webPageJsonLd(route)];
  if (route.kind === 'service') out.push(serviceJsonLd(route));
  const faqs = faqsByPath[route.path];
  if (faqs && faqs.length >= 1) out.push(faqJsonLd(route, faqs));
  if (route.path !== '/') out.push(breadcrumbJsonLd(route));
  if (route.path === PRICING_PATH) out.push(offerCatalogJsonLd());
  return out;
};
