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
      'Agentic AI consulting and Azure modernization for Microsoft and .NET teams that need practical delivery, clear architecture, and a decision-ready next step.',
    breadcrumb: 'Home',
    sitemap: { priority: 1.0, changefreq: 'weekly' },
    kind: 'home',
  }),
  route({
    path: '/services',
    title: 'AI Strategy and Azure Services',
    description:
      'Explore consulting services across business strategy, data readiness, and adoption planning for AI, Azure modernization, and Microsoft platform work.',
    breadcrumb: 'Services',
    sitemap: { priority: 0.9, changefreq: 'monthly' },
    kind: 'info',
  }),
  route({
    path: '/ai-strategy-roadmap',
    title: 'AI Strategy Roadmap',
    description:
      'A practical AI strategy roadmap that connects business outcomes, data readiness, and adoption planning into a sequenced plan your team can act on.',
    breadcrumb: 'AI Strategy Roadmap',
    sitemap: { priority: 0.8, changefreq: 'monthly' },
    kind: 'roadmap',
  }),
  route({
    path: '/about',
    title: 'About King David Consulting',
    description:
      'Learn about King David Consulting LLC, a focused practice helping organizations with AI strategy, data readiness, and modernization using clear architecture.',
    breadcrumb: 'About',
    sitemap: { priority: 0.6, changefreq: 'yearly' },
    kind: 'info',
  }),
  route({
    path: '/contact',
    title: 'Contact King David Consulting',
    description:
      'Send a message to King David Consulting LLC to talk through your AI strategy, Azure, or modernization decision. We reply with a clear next step.',
    breadcrumb: 'Contact',
    sitemap: { priority: 0.8, changefreq: 'yearly' },
    kind: 'contact',
  }),
  route({
    path: '/case-studies',
    title: 'Case Studies',
    description:
      'Proof organized by what clients need: how the offer translates into clear priorities, data readiness, and adoption planning, shown as reusable proof patterns.',
    breadcrumb: 'Case Studies',
    sitemap: { priority: 0.6, changefreq: 'monthly' },
    kind: 'info',
  }),
  route({
    path: '/projects',
    title: 'Projects and Selected Work',
    description:
      'Selected projects showing how King David Consulting connects business strategy, data readiness, and adoption planning to tangible delivery work.',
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
    title: 'Azure Migration and Modernization',
    description:
      'Azure migration and modernization consulting for teams needing cloud architecture, security, cost optimization, governance, and an AI-ready foundation.',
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
      'Microsoft Copilot consulting for organizations that need readiness assessment, governance, adoption strategy, training, and practical AI productivity planning.',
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
      'Azure AI agent development for businesses exploring agentic AI, workflow automation, Microsoft Agent Framework, Azure OpenAI, and multi-agent systems.',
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
      '.NET modernization services for legacy .NET Framework applications: migration strategy, Azure-native architecture, security, and DevOps improvements.',
    ogDescription: 'Modernize legacy .NET applications with migration planning, Azure-native architecture, and DevOps improvements.',
    breadcrumb: '.NET Modernization Services',
    sitemap: { priority: 0.9, changefreq: 'monthly' },
    kind: 'service',
    serviceName: '.NET Modernization Services',
  }),
  route({
    path: '/for-ministries',
    title: 'Technology Consulting for Ministries',
    description:
      'Technology consulting for ministries and faith-based groups: stewardship, responsible AI, Microsoft nonprofit benefits, and workflow automation.',
    ogDescription: 'Support churches, ministries, and faith-based organizations with responsible technology stewardship and practical automation.',
    breadcrumb: 'Technology Consulting for Ministries',
    sitemap: { priority: 0.7, changefreq: 'monthly' },
    kind: 'service',
    serviceName: 'Technology Consulting for Ministries',
  }),
  route({
    path: '/azure-cost-optimization',
    title: 'Azure Cost Optimization',
    description:
      'Azure cost optimization services for organizations that need spend analysis, waste reduction, governance improvements, and ongoing cloud cost control.',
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
    description: 'We could not send your message to King David Consulting LLC. Please try again later or email us directly.',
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
