import { siteForHost } from '../../../api/src/shared/analytics.ts';
import { STATUS } from './contactContract.ts';
import { CONTENT_DATES } from './contentDates.ts';
import type { SiteRoute } from './types';

export const SITE_ORIGIN = 'https://kingdavidconsulting.com';
export const SITE_NAME = 'King David Consulting LLC';
export const SITE_SHORT_NAME = 'KDCLLC';
/** Brand suffix of page titles; shorter than SITE_NAME to leave room for the page topic. */
export const TITLE_BRAND = 'King David Consulting';

const markdownFor = (path: string) => (path === '/' ? '/index.md' : `${path}.md`);

type RouteInput = SiteRoute extends infer R ? (R extends SiteRoute ? Omit<R, 'markdownPath'> : never) : never;

const route = (input: RouteInput): SiteRoute => ({ ...input, markdownPath: markdownFor(input.path) });

type IndexedRouteInput = RouteInput extends infer R ? (R extends RouteInput ? Omit<R, 'updated'> : never) : never;

/** An indexable route: its `updated` date comes from CONTENT_DATES. */
const indexed = (input: IndexedRouteInput): SiteRoute => {
  const entry = CONTENT_DATES[input.path];
  if (!entry) throw new Error(`routes: no CONTENT_DATES entry for ${input.path}; add it to site/contentDates.ts`);
  return route({ ...input, updated: entry.updated });
};

export const siteRoutes: SiteRoute[] = [
  indexed({
    path: '/',
    title: 'Forward-Deployed AI Engineers | King David Consulting',
    description:
      'Forward-deployed engineers (FDE) for businesses and ministries: senior Azure and AI engineers who embed with your team, ship to production and hand it all over.',
    breadcrumb: 'Home',
    sitemap: { priority: 1.0, changefreq: 'weekly' },
    kind: 'home',
  }),
  indexed({
    path: '/services',
    title: 'FDE Services for Azure & AI',
    description:
      'Forward-deployed engineering for businesses and ministries: Azure migration, .NET modernization, AI agents, Copilot readiness and Azure cost reviews.',
    breadcrumb: 'Services',
    sitemap: { priority: 0.9, changefreq: 'monthly' },
    kind: 'info',
  }),
  indexed({
    path: '/pricing',
    title: 'Pricing and Engagement Terms',
    description:
      'Starting prices, durations and terms for every engagement, from a two-week Diagnostic Sprint to an embedded engineer. You own all code and IP.',
    breadcrumb: 'Pricing',
    sitemap: { priority: 0.8, changefreq: 'monthly' },
    kind: 'info',
  }),
  indexed({
    path: '/work',
    title: 'Work and Open-Source Proof',
    description:
      'Inspect our work: what our embedded engineers deliver, open-source projects on GitHub, ministries we have served, and past client logos.',
    breadcrumb: 'Work',
    sitemap: { priority: 0.8, changefreq: 'monthly' },
    kind: 'info',
  }),
  indexed({
    path: '/ai-strategy-roadmap',
    title: 'AI Strategy Roadmap in 5 Stages',
    description:
      'A five-stage AI strategy roadmap with a quick self-check: find your readiness stage, see which value driver needs attention first, and plan your next step.',
    breadcrumb: 'AI Strategy Roadmap',
    sitemap: { priority: 0.8, changefreq: 'monthly' },
    kind: 'roadmap',
  }),
  indexed({
    path: '/about',
    title: 'About Our Practice',
    description:
      'Senior Azure and AI engineers working in .NET, Python, Rust and TypeScript, taking a small number of engagements at a time.',
    breadcrumb: 'About',
    sitemap: { priority: 0.6, changefreq: 'yearly' },
    kind: 'info',
  }),
  indexed({
    path: '/contact',
    title: 'Contact Us About Your Project',
    description:
      'Tell us what you are building or fixing on Azure or AI, in .NET, Python, Rust or TypeScript. Use the contact form; we reply within one business day.',
    breadcrumb: 'Contact',
    sitemap: { priority: 0.8, changefreq: 'yearly' },
    kind: 'contact',
  }),
  indexed({
    path: '/azure-migration-modernization',
    title: 'Azure Migration & Modernization',
    description:
      'Senior engineers who plan and run your Azure migration inside your repos and tenant, with architecture, security and governance built in.',
    ogDescription: 'Embedded engineers for Azure migration, modernization, governance and cost control, with a full handover.',
    breadcrumb: 'Azure Migration and Modernization',
    sitemap: { priority: 0.9, changefreq: 'monthly' },
    kind: 'service',
    serviceName: 'Azure Migration and Modernization',
  }),
  indexed({
    path: '/microsoft-copilot-consulting',
    title: 'Copilot Readiness Consulting',
    description:
      'Microsoft 365 Copilot readiness: a data-oversharing and permissions review, governance guardrails and a pilot plan for named roles.',
    ogDescription: 'Copilot permissions review, governance guardrails and a pilot plan for Microsoft 365 organizations.',
    breadcrumb: 'Microsoft Copilot Consulting',
    sitemap: { priority: 0.9, changefreq: 'monthly' },
    kind: 'service',
    serviceName: 'Microsoft Copilot Consulting',
  }),
  indexed({
    path: '/ai-agent-development-azure',
    title: 'Azure AI Agent Development',
    description:
      'We build one working AI agent workflow on Azure and run it in production, with evaluation measures and a clear go or no-go decision.',
    ogDescription:
      'Production AI agent pilots on Azure in Python or .NET, with Agent Framework, Semantic Kernel or LangGraph, MCP and observability.',
    breadcrumb: 'Azure AI Agent Development',
    sitemap: { priority: 0.9, changefreq: 'monthly' },
    kind: 'service',
    serviceName: 'Azure AI Agent Development',
  }),
  indexed({
    path: '/dotnet-modernization',
    title: '.NET Modernization Services',
    description:
      'Senior .NET engineers who modernize legacy .NET Framework apps with you: assessment, migration, Azure-native architecture and DevOps.',
    ogDescription: 'Modernize legacy .NET applications with embedded engineers, Azure-native architecture and DevOps improvements.',
    breadcrumb: '.NET Modernization Services',
    sitemap: { priority: 0.9, changefreq: 'monthly' },
    kind: 'service',
    serviceName: '.NET Modernization Services',
  }),
  indexed({
    path: '/for-ministries',
    title: 'Church and Ministry Technology',
    description:
      'Forward-deployed Azure and AI engineers for churches, ministries and faith-based nonprofits, working beside your staff. 20% off for registered 501(c)(3)s.',
    ogDescription:
      'Forward-deployed engineers for ministries and nonprofits, with a stewardship rate for registered 501(c)(3) organizations.',
    breadcrumb: 'Technology Consulting for Ministries',
    sitemap: { priority: 0.7, changefreq: 'monthly' },
    kind: 'service',
    serviceName: 'Technology Consulting for Ministries',
  }),
  indexed({
    path: '/azure-cost-optimization',
    title: 'Azure Cost Optimization',
    description:
      'A fixed-scope Azure cost review: spend analysis, waste findings ranked by savings and a cost-control plan. The fee is credited toward follow-on work.',
    ogDescription: 'Find and fix Azure waste with a ranked savings review and a practical cost-control plan.',
    breadcrumb: 'Azure Cost Optimization',
    sitemap: { priority: 0.9, changefreq: 'monthly' },
    kind: 'service',
    serviceName: 'Azure Cost Optimization',
  }),
  indexed({
    path: '/agent-kit',
    title: 'Agent Kit Adoption for Teams',
    description:
      'Join the waitlist to have agent-kit installed and tuned in your repo, with an orchestrator, worker and evaluator loop your team can trust.',
    breadcrumb: 'Agent Kit',
    sitemap: { priority: 0.8, changefreq: 'monthly' },
    kind: 'info',
  }),
  indexed({
    path: '/forward-deployed-engineer',
    title: 'What Is a Forward-Deployed Engineer?',
    description:
      'What a forward-deployed engineer does, how an embedded engagement runs from first question to handover, and when this model fits your team.',
    breadcrumb: 'Forward-Deployed Engineer',
    sitemap: { priority: 0.7, changefreq: 'monthly' },
    kind: 'info',
  }),
  indexed({
    path: '/fde-vs-staff-augmentation',
    title: 'FDE vs Staff Augmentation',
    // The full comparison name plus the brand suffix exceeds 60 characters, so only the share title carries it.
    ogTitle: 'FDE vs Staff Augmentation vs Consulting',
    description:
      'Compare forward-deployed engineering, staff augmentation and consulting: who owns delivery, how work is scoped and what your team keeps afterward.',
    breadcrumb: 'FDE vs Staff Augmentation',
    sitemap: { priority: 0.7, changefreq: 'monthly' },
    kind: 'info',
  }),
  indexed({
    path: '/sample-deliverables',
    title: 'Sample Engagement Deliverables',
    description:
      'Blank templates for Azure cost review findings, migration readiness, AI agent go/no-go evaluation and architecture decision records. No client data.',
    breadcrumb: 'Sample Deliverables',
    sitemap: { priority: 0.7, changefreq: 'monthly' },
    kind: 'info',
  }),
  indexed({
    path: '/for-microsoft-partners',
    title: 'FDE for Microsoft Partners',
    description:
      'Forward-deployed engineers for Microsoft partners who need Azure, AI or .NET delivery capacity on client projects, with a full handover.',
    breadcrumb: 'For Microsoft Partners',
    sitemap: { priority: 0.7, changefreq: 'monthly' },
    kind: 'info',
  }),
  indexed({
    path: '/privacy',
    title: 'Privacy Notice',
    description:
      'How King David Consulting LLC collects, uses, stores and deletes personal data across this website, and how to ask for access or deletion.',
    breadcrumb: 'Privacy',
    sitemap: { priority: 0.3, changefreq: 'yearly' },
    kind: 'info',
  }),
];

export const NOT_FOUND_ROUTE: SiteRoute = route({
  path: '/404',
  title: 'Page not found',
  description: 'The page you were looking for could not be found. Return to the King David Consulting LLC home page or contact us.',
  breadcrumb: 'Page not found',
  sitemap: { priority: 0, changefreq: 'yearly' },
  kind: 'info',
  noindex: true,
  updated: '2026-12-26',
});

/** Prerendered, noindex pages the contact API redirects to. Deliberately outside siteRoutes. */
export const CONTACT_STATUS_ROUTES: SiteRoute[] = [
  route({
    path: STATUS.sent.path,
    title: STATUS.sent.title,
    description: 'Your message to King David Consulting LLC has been sent. We will reply as soon as we can with a clear next step.',
    breadcrumb: STATUS.sent.title,
    sitemap: { priority: 0, changefreq: 'yearly' },
    kind: 'contact',
    noindex: true,
    updated: '2026-12-21',
  }),
  route({
    path: STATUS.error.path,
    title: STATUS.error.title,
    description: 'We could not send your message to King David Consulting LLC. Please try again in a few minutes.',
    breadcrumb: STATUS.error.title,
    sitemap: { priority: 0, changefreq: 'yearly' },
    kind: 'contact',
    noindex: true,
    updated: '2026-12-21',
  }),
];

/**
 * Private outreach admin (SWA `admin` role). Deliberately outside siteRoutes: prerendered as a
 * noindex empty shell only, with no markdown, sitemap or llms entry.
 */
export const ADMIN_ROUTE: SiteRoute = route({
  path: '/admin',
  title: 'Outreach admin',
  description: 'Private outreach admin for King David Consulting LLC.',
  breadcrumb: 'Outreach admin',
  sitemap: { priority: 0, changefreq: 'yearly' },
  kind: 'info',
  noindex: true,
  updated: '2026-12-26',
});

/** True for `/admin`, `/admin/` and `/admin/...`; false for look-alikes such as `/administrator`. */
export const isAdminPath = (pathname: string): boolean => pathname === ADMIN_ROUTE.path || pathname.startsWith(`${ADMIN_ROUTE.path}/`);

/** Whether analytics (Microsoft Clarity) may run: only on a main-site production host, never on the admin area. */
export const shouldTrack = (pathname: string, hostname: string): boolean => !isAdminPath(pathname) && siteForHost(hostname) === 'main';

export const getRoute = (path: string): SiteRoute | undefined => {
  const normalized = path.length > 1 && path.endsWith('/') ? path.slice(0, -1) : path;
  return siteRoutes.find((r) => r.path === normalized);
};

/**
 * Site-relative share image of a route. Home and noindex pages use the default image.
 * Defined here rather than in head.ts so that jsonLd.ts can use it without an import cycle.
 */
export const ogImageFor = (route: SiteRoute): string =>
  route.path === '/' || route.noindex ? '/images/og-default.png' : (route.ogImage ?? `/images/og/${route.path.slice(1)}.png`);

export const absoluteUrl = (path: string): string => {
  if (path === '/') return `${SITE_ORIGIN}/`;
  const trimmed = path.endsWith('/') ? path.slice(0, -1) : path;
  return `${SITE_ORIGIN}${trimmed}`;
};
