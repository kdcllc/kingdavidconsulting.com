import { faqsByPath } from '../content/faqs';
import { SITE_NAME, SITE_ORIGIN, absoluteUrl, siteRoutes } from './routes';
import type { Faq, SiteRoute } from './types';

const CONTEXT = 'https://schema.org';
const LOGO_URL = `${SITE_ORIGIN}/images/logos/site-logo-large.png`;
const SERVICE_TYPE = 'Forward-deployed engineering';
// We take clients anywhere in the world (owner decision, 2026-12-12).
const AREA_SERVED = 'Worldwide';
const MINISTRY_PATH = '/for-ministries';

const BUSINESS_AUDIENCE = { '@type': 'BusinessAudience', audienceType: 'Businesses on Azure and Microsoft 365' };
const MINISTRY_AUDIENCE = { '@type': 'Audience', audienceType: 'Churches, ministries and faith-based nonprofits' };

const homeDescription = (): string | undefined => siteRoutes.find((r) => r.path === '/')?.description;

const organizationJsonLd = () => ({
  '@context': CONTEXT,
  '@type': ['Organization', 'ProfessionalService'],
  name: SITE_NAME,
  url: `${SITE_ORIGIN}/`,
  logo: LOGO_URL,
  description: homeDescription(),
  areaServed: AREA_SERVED,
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
  name: SITE_NAME,
  url: `${SITE_ORIGIN}/`,
});

// Service (not ProfessionalService): each page describes one offering of the one business,
// and only Service carries serviceType and audience.
const serviceJsonLd = (route: SiteRoute) => ({
  '@context': CONTEXT,
  '@type': 'Service',
  name: route.serviceName ?? route.title,
  serviceType: SERVICE_TYPE,
  description: route.description,
  url: absoluteUrl(route.path),
  areaServed: AREA_SERVED,
  audience: route.path === MINISTRY_PATH ? MINISTRY_AUDIENCE : [BUSINESS_AUDIENCE, MINISTRY_AUDIENCE],
  provider: {
    '@type': 'Organization',
    name: SITE_NAME,
    url: `${SITE_ORIGIN}/`,
  },
});

const faqJsonLd = (name: string, faqs: Faq[]) => ({
  '@context': CONTEXT,
  '@type': 'FAQPage',
  name,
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
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
};

export const jsonLdForRoute = (route: SiteRoute): object[] => {
  const out: object[] = [];
  if (route.path === '/') out.push(websiteJsonLd(), organizationJsonLd());
  if (route.kind === 'service') out.push(serviceJsonLd(route));
  const faqs = faqsByPath[route.path];
  if (faqs && faqs.length >= 1) out.push(faqJsonLd(route.serviceName ?? route.title, faqs));
  if (route.path !== '/' && !route.noindex) out.push(breadcrumbJsonLd(route));
  return out;
};
