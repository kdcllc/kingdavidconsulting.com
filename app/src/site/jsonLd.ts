import { faqsByPath } from '../content/faqs';
import { SITE_NAME, SITE_ORIGIN, absoluteUrl } from './routes';
import type { Faq, SiteRoute } from './types';

const CONTEXT = 'https://schema.org';
const LOGO_URL = `${SITE_ORIGIN}/images/logos/site-logo-large.png`;

export const organizationJsonLd = () => ({
  '@context': CONTEXT,
  '@type': ['Organization', 'ProfessionalService'],
  name: SITE_NAME,
  url: `${SITE_ORIGIN}/`,
  logo: LOGO_URL,
  email: 'inquiries@kingdavidconsulting.com',
  areaServed: 'United States',
  knowsAbout: ['AI strategy', 'Agentic AI', 'Microsoft Azure', '.NET modernization', 'Microsoft Copilot', 'Azure cost optimization'],
});

export const websiteJsonLd = () => ({
  '@context': CONTEXT,
  '@type': 'WebSite',
  name: SITE_NAME,
  url: `${SITE_ORIGIN}/`,
});

export const serviceJsonLd = (route: SiteRoute) => ({
  '@context': CONTEXT,
  '@type': 'ProfessionalService',
  name: route.serviceName ?? route.title,
  description: route.description,
  url: absoluteUrl(route.path),
  areaServed: 'United States',
  provider: {
    '@type': 'Organization',
    name: SITE_NAME,
    url: `${SITE_ORIGIN}/`,
  },
});

export const faqJsonLd = (name: string, faqs: Faq[]) => ({
  '@context': CONTEXT,
  '@type': 'FAQPage',
  name,
  mainEntity: faqs.map((faq) => ({
    '@type': 'Question',
    name: faq.question,
    acceptedAnswer: { '@type': 'Answer', text: faq.answer },
  })),
});

export const breadcrumbJsonLd = (route: SiteRoute) => {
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
