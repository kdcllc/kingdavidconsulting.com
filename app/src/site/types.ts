export type Faq = { question: string; answer: string };

export type SiteRoute = {
  /** Leading `/`, no trailing slash except for the root. */
  path: string;
  /** Page title without the site suffix. */
  title: string;
  /** 50-160 characters. */
  description: string;
  ogTitle?: string;
  ogDescription?: string;
  /** Breadcrumb label. */
  breadcrumb: string;
  sitemap: { priority: number; changefreq: 'weekly' | 'monthly' | 'yearly' };
  kind: 'home' | 'service' | 'roadmap' | 'info' | 'contact';
  /** Required when `kind` is `service`; absent otherwise. */
  serviceName?: string;
  markdownPath: string;
  /** Default false. */
  noindex?: boolean;
};
