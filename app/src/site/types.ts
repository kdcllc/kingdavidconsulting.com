export type Faq = { question: string; answer: string };

type BaseRoute = {
  /** Leading `/`, no trailing slash except for the root. */
  path: string;
  /** Page title without the site suffix. */
  title: string;
  /** 50-160 characters. */
  description: string;
  ogTitle?: string;
  ogDescription?: string;
  /** Site-relative share image path; see ogImageFor for the default. */
  ogImage?: string;
  /** Breadcrumb label. */
  breadcrumb: string;
  sitemap: { priority: number; changefreq: 'weekly' | 'monthly' | 'yearly' };
  markdownPath: string;
  /** Content date, `YYYY-MM-DD`; drives sitemap `<lastmod>` and JSON-LD `dateModified`. */
  updated: string;
  /** Default false. */
  noindex?: boolean;
};

/** `serviceName` is required for service routes and absent for every other kind. */
export type SiteRoute =
  | (BaseRoute & { kind: 'service'; serviceName: string })
  | (BaseRoute & { kind: 'home' | 'roadmap' | 'info' | 'contact'; serviceName?: undefined });
