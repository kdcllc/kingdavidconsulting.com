import PageHero from '../components/PageHero';
import { contactDrafts } from '../utils/contactDrafts';
import { buildFaqJsonLd, buildServiceJsonLd, SeoHead } from '../utils/seo';
import { FAQList, PageSection, PillarCTA, TwoColumnList } from './PageComponents';

const faqs = [
  { question: 'Should every .NET Framework app be rewritten?', answer: 'No. Some systems are better upgraded in place, some are refactored incrementally, and some benefit from a re-architecture. The right path depends on risk and business value.' },
  { question: 'Do you help with legacy .NET migration planning?', answer: 'Yes. Modernization engagements begin with assessment, dependency mapping, and strategy selection before implementation work starts.' },
  { question: 'Can modernization include DevOps changes?', answer: 'Yes. Build pipelines, deployment processes, testing, and release controls are often part of a successful modernization roadmap.' },
  { question: 'Do you modernize for Azure-native hosting?', answer: 'Yes. Azure-native architecture is often the target when the application benefits from managed services, better observability, and cleaner operational controls.' },
];

const jsonLd = [
  buildServiceJsonLd(
    '.NET Modernization Services',
    '.NET modernization services for organizations running legacy applications that need migration strategy, Azure-native architecture, and DevOps modernization.',
    '/dotnet-modernization',
  ),
  buildFaqJsonLd('.NET Modernization Services', faqs),
];

export const DotnetModernizationPage = () => (
  <>
    <SeoHead title=".NET Modernization Services" description=".NET modernization services for organizations with legacy .NET Framework applications that need migration strategy, Azure-native architecture, security, and DevOps improvements." canonicalPath="/dotnet-modernization" openGraphTitle=".NET Modernization Services" openGraphDescription="Modernize legacy .NET applications with migration planning, Azure-native architecture, and DevOps improvements." jsonLd={jsonLd} />
    <PageHero eyebrow="Modernization" title=".NET modernization services that protect the business while the platform changes." description="King David Consulting LLC helps organizations move older .NET applications toward modern hosting, better maintainability, and cleaner delivery processes without treating modernization as a blind rewrite." primaryAction={{ label: 'Request a Modernization Assessment', href: contactDrafts.dotnetModernization }} secondaryAction={{ label: 'Visit the Contact page', href: '/contact', variant: 'secondary' }} />
    <PageSection kicker="Risk" title="Risks of staying on legacy .NET" description="Older applications often keep working longer than they should, but the hidden cost shows up in maintenance, security, and delivery velocity.">
      <TwoColumnList leftTitle="Typical risks" rightTitle="Why modernization matters" leftItems={['Rising maintenance overhead and specialist dependency', 'Security controls that lag current standards', 'Slow release cycles and fragile deployments', 'Architecture that blocks cloud-native improvements']} rightItems={['Create a sustainable operating model', 'Reduce release friction and operational risk', 'Improve compatibility with Azure services', 'Open the door to observability and automation improvements']} />
    </PageSection>
    <PageSection kicker="Assessment" title="Modernization assessment" description="A useful assessment identifies the real constraints before the team commits to a strategy.">
      <div className="pillar-grid">{['Codebase and framework version review', 'Dependency and integration mapping', 'Hosting and infrastructure analysis', 'Risk-based modernization recommendations'].map((item) => <article key={item} className="pillar-card"><p>{item}</p></article>)}</div>
    </PageSection>
    <PageSection kicker="Strategy" title="Migration strategies" description="Not every modernization path is the same. The right approach depends on risk tolerance, budget, and the state of the application.">
      <div className="pillar-grid">{['Incremental upgrade of the existing application', 'Refactor and extract services over time', 'Partial rewrite where the value is clear', 'Replatform to Azure with minimal code change where appropriate'].map((item) => <article key={item} className="pillar-card"><p>{item}</p></article>)}</div>
    </PageSection>
    <PageSection kicker="Architecture" title="Azure-native architecture" description="Modernized applications usually benefit from a cleaner division of responsibilities and more managed services.">
      <div className="pillar-grid">{['App hosting choices aligned to workload shape', 'Managed identity and secret handling patterns', 'Logging, metrics, and diagnostics from day one', 'Support for resilient integration patterns'].map((item) => <article key={item} className="pillar-card"><p>{item}</p></article>)}</div>
    </PageSection>
    <PageSection kicker="Delivery" title="DevOps modernization" description="Release engineering is usually part of the modernization story because old deployment habits often become the bottleneck.">
      <div className="pillar-grid">{['Automated build and test workflows', 'Predictable deployment approvals', 'Branching and release hygiene improvements', 'Environment configuration management'].map((item) => <article key={item} className="pillar-card"><p>{item}</p></article>)}</div>
    </PageSection>
    <PageSection kicker="Controls" title="Security and compliance" description="Modernization should improve security posture rather than preserve old weaknesses in a new hosting environment.">
      <div className="pillar-grid">{['Identity and access modernization', 'Secrets, certificates, and configuration handling', 'Auditability and change traceability', 'Azure governance and least privilege planning'].map((item) => <article key={item} className="pillar-card"><p>{item}</p></article>)}</div>
    </PageSection>
    <PageSection kicker="Roadmap" title="Modernization roadmap" description="The roadmap should show which changes happen first, what depends on them, and how the business will know the work is improving the platform.">
      <div className="pillar-grid">{['Inventory and priority ranking', 'Strategy selection and target state definition', 'Pilot implementation and validation', 'Scale-out roadmap and follow-on improvements'].map((item) => <article key={item} className="pillar-card"><p>{item}</p></article>)}</div>
    </PageSection>
    <PageSection kicker="FAQ" title="Frequently asked questions" description="Common questions from teams planning .NET modernization work.">
      <FAQList items={faqs} />
    </PageSection>
    <PillarCTA title="Request a Modernization Assessment" description="If your older .NET application is slowing delivery or creating operational risk, start with an assessment and modernization roadmap." primaryAction={{ label: 'Request a Modernization Assessment', href: contactDrafts.dotnetModernization }} secondaryAction={{ label: 'Discuss Azure migration', href: '/azure-migration-modernization' }} />
  </>
);