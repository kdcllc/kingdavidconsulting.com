import { STATUS } from './contactContract';
import type { SiteRoute } from './types';

export const SITE_ORIGIN = 'https://kingdavidconsulting.com';
export const SITE_NAME = 'King David Consulting LLC';

const markdownFor = (path: string) => (path === '/' ? '/index.md' : `${path}.md`);

type RouteInput = SiteRoute extends infer R ? (R extends SiteRoute ? Omit<R, 'markdownPath'> : never) : never;

const route = (input: RouteInput): SiteRoute => ({ ...input, markdownPath: markdownFor(input.path) });

export const siteRoutes: SiteRoute[] = [
  route({
    path: '/',
    title: 'King David Consulting LLC | Agentic AI & Azure Modernization',
    description:
      'Agentic AI and Azure modernization consulting for Microsoft and .NET teams: find your AI readiness stage and get a clear, decision-ready next step.',
    breadcrumb: 'Home',
    sitemap: { priority: 1.0, changefreq: 'weekly' },
    kind: 'home',
  }),
  route({
    path: '/services',
    title: 'AI & Azure Consulting Services',
    description:
      'AI strategy, Microsoft Copilot, Azure AI agents, Azure migration, .NET modernization, and Azure cost optimization services. Find the right starting point.',
    breadcrumb: 'Services',
    sitemap: { priority: 0.9, changefreq: 'monthly' },
    kind: 'info',
  }),
  route({
    path: '/ai-strategy-roadmap',
    title: 'AI Strategy Roadmap in 5 Stages',
    description:
      'A five-stage AI strategy roadmap with a quick self-check: find your readiness stage, see which value driver needs attention first, and plan your next step.',
    breadcrumb: 'AI Strategy Roadmap',
    sitemap: { priority: 0.8, changefreq: 'monthly' },
    kind: 'roadmap',
  }),
  route({
    path: '/about',
    title: 'About Our AI & Azure Practice',
    description:
      'King David Consulting LLC is a focused AI and Azure consulting practice for Microsoft and .NET teams: AI strategy, data readiness, and modernization.',
    breadcrumb: 'About',
    sitemap: { priority: 0.6, changefreq: 'yearly' },
    kind: 'info',
  }),
  route({
    path: '/contact',
    title: 'Contact Us About AI & Azure',
    description:
      'Contact King David Consulting about AI strategy, Microsoft Copilot, AI agents on Azure, Azure migration, or .NET modernization. Start with a use-case review.',
    breadcrumb: 'Contact',
    sitemap: { priority: 0.8, changefreq: 'yearly' },
    kind: 'contact',
  }),
  route({
    path: '/case-studies',
    title: 'AI Delivery Approach Patterns',
    description:
      'Reusable AI delivery patterns for business strategy, data readiness, and human-centered adoption, with when to use each one and how it guides delivery.',
    breadcrumb: 'Approach Patterns',
    sitemap: { priority: 0.6, changefreq: 'monthly' },
    kind: 'info',
  }),
  route({
    path: '/projects',
    title: 'How We Deliver AI & Azure Work',
    description:
      'The working principles King David Consulting brings to AI, Azure, and .NET work: outcome focus, data readiness, and human-centered rollout.',
    breadcrumb: 'Projects',
    sitemap: { priority: 0.6, changefreq: 'monthly' },
    kind: 'info',
  }),
  route({
    path: '/clients',
    title: 'Clients and Organizations Served',
    description:
      'Organizations that have worked with King David Consulting, with Microsoft-friendly delivery, Azure readiness, and practical implementation patterns.',
    breadcrumb: 'Clients',
    sitemap: { priority: 0.5, changefreq: 'yearly' },
    kind: 'info',
  }),
  route({
    path: '/azure-migration-modernization',
    title: 'Azure Migration & Modernization',
    description:
      'Azure migration and modernization consulting: sequenced migration plans, cloud architecture, security, governance, and an AI-ready foundation on Azure.',
    ogDescription: 'Practical Azure migration, modernization, governance, cost optimization, and AI-ready architecture planning.',
    breadcrumb: 'Azure Migration and Modernization',
    sitemap: { priority: 0.9, changefreq: 'monthly' },
    kind: 'service',
    serviceName: 'Azure Migration and Modernization',
  }),
  route({
    path: '/microsoft-copilot-consulting',
    title: 'Microsoft Copilot Consulting',
    description:
      'Microsoft 365 Copilot consulting: readiness assessment, governance, adoption strategy, and training so your Copilot rollout supports real work.',
    ogDescription: 'Copilot readiness, governance, adoption strategy, and enablement for Microsoft 365 organizations.',
    breadcrumb: 'Microsoft Copilot Consulting',
    sitemap: { priority: 0.9, changefreq: 'monthly' },
    kind: 'service',
    serviceName: 'Microsoft Copilot Consulting',
  }),
  route({
    path: '/ai-agent-development-azure',
    title: 'Azure AI Agent Development',
    description:
      'Azure AI agent development with Microsoft Agent Framework, Azure OpenAI, and MCP: governed agent pilots for workflow automation. Discuss a pilot.',
    ogDescription: 'Build practical AI agent pilots on Azure with Microsoft Agent Framework, MCP, Azure OpenAI, and observability.',
    breadcrumb: 'Azure AI Agent Development',
    sitemap: { priority: 0.9, changefreq: 'monthly' },
    kind: 'service',
    serviceName: 'Azure AI Agent Development',
  }),
  route({
    path: '/dotnet-modernization',
    title: '.NET Modernization Services',
    description:
      '.NET modernization services for legacy .NET Framework apps: assessment, migration strategy, Azure-native architecture, and DevOps. Request an assessment.',
    ogDescription: 'Modernize legacy .NET applications with migration planning, Azure-native architecture, and DevOps improvements.',
    breadcrumb: '.NET Modernization Services',
    sitemap: { priority: 0.9, changefreq: 'monthly' },
    kind: 'service',
    serviceName: '.NET Modernization Services',
  }),
  route({
    path: '/for-ministries',
    title: 'Ministry Technology Consulting',
    description:
      'Technology consulting for churches, ministries, and faith-based nonprofits: stewardship, responsible AI, Microsoft nonprofit benefits, and automation.',
    ogDescription: 'Support churches, ministries, and faith-based organizations with responsible technology stewardship and practical automation.',
    breadcrumb: 'Technology Consulting for Ministries',
    sitemap: { priority: 0.7, changefreq: 'monthly' },
    kind: 'service',
    serviceName: 'Technology Consulting for Ministries',
  }),
  route({
    path: '/azure-cost-optimization',
    title: 'Azure Cost Optimization Services',
    description:
      'Azure cost optimization: spend analysis, waste reduction, governance, and ongoing cloud cost control without hurting reliability. Request a review.',
    ogDescription: 'Reduce Azure costs with a practical review of waste patterns, governance, and ongoing optimization.',
    breadcrumb: 'Azure Cost Optimization',
    sitemap: { priority: 0.9, changefreq: 'monthly' },
    kind: 'service',
    serviceName: 'Azure Cost Optimization',
  }),
];

export const NOT_FOUND_ROUTE: SiteRoute = route({
  path: '/404',
  title: 'Page not found',
  description: 'The page you were looking for could not be found. Return to the King David Consulting home page or contact us.',
  breadcrumb: 'Page not found',
  sitemap: { priority: 0, changefreq: 'yearly' },
  kind: 'info',
  noindex: true,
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
  }),
  route({
    path: STATUS.error.path,
    title: STATUS.error.title,
    description: 'We could not send your message to King David Consulting LLC. Please try again in a few minutes.',
    breadcrumb: STATUS.error.title,
    sitemap: { priority: 0, changefreq: 'yearly' },
    kind: 'contact',
    noindex: true,
  }),
];

export const getRoute = (path: string): SiteRoute | undefined => {
  const normalized = path.length > 1 && path.endsWith('/') ? path.slice(0, -1) : path;
  return siteRoutes.find((r) => r.path === normalized);
};

export const absoluteUrl = (path: string): string => {
  if (path === '/') return `${SITE_ORIGIN}/`;
  const trimmed = path.endsWith('/') ? path.slice(0, -1) : path;
  return `${SITE_ORIGIN}${trimmed}`;
};
