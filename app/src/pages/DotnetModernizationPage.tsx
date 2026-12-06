import { Link } from 'react-router-dom';
import PageHero from '../components/PageHero';
import type { TopicId } from '../site/contactContract';
import FaqSection from '../components/FaqSection';
import { faqsByPath } from '../content/faqs';
import { PageSection, PillarCTA, RoadmapFit, TwoColumnList } from './PageComponents';

const TOPIC: TopicId = 'dotnet-modernization';
const CONTACT_HREF = `/contact?topic=${TOPIC}`;

export const DotnetModernizationPage = () => (
  <>
    <PageHero image="/images/services/dotnet-modernization.webp" eyebrow="Modernization" title=".NET modernization services that protect the business while the platform changes." description="King David Consulting LLC helps organizations move older .NET applications toward modern hosting, better maintainability, and cleaner delivery processes without treating modernization as a blind rewrite." primaryAction={{ label: 'Contact us', href: CONTACT_HREF }} secondaryAction={{ label: 'Request a Modernization Assessment', href: CONTACT_HREF, variant: 'secondary' }} />
    <RoadmapFit path="/dotnet-modernization" />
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
    <PageSection kicker="Related" title="Related service" description="Application modernization often runs alongside the move to Azure.">
      <p className="section-description">See <Link to="/azure-migration-modernization">Azure migration and modernization</Link> for landing zone, governance, and migration sequencing support.</p>
    </PageSection>
    <FaqSection faqs={faqsByPath['/dotnet-modernization']} />
    <PillarCTA title="Request a Modernization Assessment" description="If your older .NET application is slowing delivery or creating operational risk, start with an assessment and modernization roadmap." primaryAction={{ label: 'Contact us', href: CONTACT_HREF }} secondaryAction={{ label: 'Request a Modernization Assessment', href: CONTACT_HREF }} />
  </>
);