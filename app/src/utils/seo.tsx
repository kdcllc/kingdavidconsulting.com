import { useEffect } from 'react';

export type SeoMetadata = {
  title: string;
  description: string;
  canonicalPath: string;
  openGraphTitle?: string;
  openGraphDescription?: string;
  ogType?: 'website' | 'article';
  jsonLd?: object | object[];
};

const upsertMeta = (name: string, content: string, isProperty = false) => {
  const selector = isProperty ? `meta[property="${name}"]` : `meta[name="${name}"]`;
  let element = document.head.querySelector<HTMLMetaElement>(selector);

  if (!element) {
    element = document.createElement('meta');
    if (isProperty) {
      element.setAttribute('property', name);
    } else {
      element.setAttribute('name', name);
    }
    document.head.appendChild(element);
  }

  element.setAttribute('content', content);
};

export const SeoHead = ({ title, description, canonicalPath, openGraphTitle, openGraphDescription, ogType = 'website', jsonLd }: SeoMetadata) => {
  useEffect(() => {
    const pageTitle = title.includes('|') ? title : `${title} | King David Consulting LLC`;
    document.title = pageTitle;
    upsertMeta('description', description);
    upsertMeta('og:title', openGraphTitle ?? title, true);
    upsertMeta('og:description', openGraphDescription ?? description, true);
    upsertMeta('og:type', ogType, true);
    upsertMeta('twitter:card', 'summary_large_image');

    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = `${window.location.origin}${canonicalPath}`;

    const jsonId = 'page-json-ld';
    let script = document.head.querySelector<HTMLScriptElement>(`script[data-jsonld="${jsonId}"]`);
    if (jsonLd) {
      if (!script) {
        script = document.createElement('script');
        script.type = 'application/ld+json';
        script.setAttribute('data-jsonld', jsonId);
        document.head.appendChild(script);
      }
      script.textContent = JSON.stringify(jsonLd);
    } else if (script) {
      script.remove();
    }
  }, [title, description, canonicalPath, openGraphTitle, openGraphDescription, ogType, jsonLd]);

  return null;
};

export const buildFaqJsonLd = (pageName: string, faqs: { question: string; answer: string }[]) => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  name: pageName,
  mainEntity: faqs.map((faq) => ({
    '@type': 'Question',
    name: faq.question,
    acceptedAnswer: {
      '@type': 'Answer',
      text: faq.answer,
    },
  })),
});

export const buildServiceJsonLd = (name: string, description: string, path: string) => ({
  '@context': 'https://schema.org',
  '@type': 'ProfessionalService',
  name,
  description,
  url: `${window.location.origin}${path}`,
  areaServed: 'United States',
  provider: {
    '@type': 'Organization',
    name: 'King David Consulting LLC',
    url: window.location.origin,
  },
});