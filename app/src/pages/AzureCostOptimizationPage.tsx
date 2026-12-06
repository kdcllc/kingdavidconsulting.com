import { Link } from 'react-router-dom';
import PageHero from '../components/PageHero';
import type { TopicId } from '../site/contactContract';
import FaqSection from '../components/FaqSection';
import { faqsByPath } from '../content/faqs';
import { PageSection, PillarCTA, RoadmapFit, TwoColumnList } from './PageComponents';

const TOPIC: TopicId = 'cost-optimization';
const CONTACT_HREF = `/contact?topic=${TOPIC}`;

export const AzureCostOptimizationPage = () => (
  <>
    <PageHero image="/images/services/azure-cost-optimization.webp" eyebrow="FinOps" title="Azure cost optimization that focuses on spend, governance, and operational discipline." description="King David Consulting LLC helps organizations identify why Azure spend is increasing, where waste patterns are hiding, and how to build a more sustainable cost management rhythm without harming the workload." primaryAction={{ label: 'Contact us', href: CONTACT_HREF }} secondaryAction={{ label: 'Request an Azure Cost Review', href: CONTACT_HREF, variant: 'secondary' }} />
    <RoadmapFit path="/azure-cost-optimization" />
    <PageSection kicker="Drivers" title="Why Azure costs increase" description="Spend drift usually has a few common causes that can be identified early if the environment is reviewed with the right lens.">
      <TwoColumnList leftTitle="Typical causes" rightTitle="What to examine" leftItems={['Resources left running after projects end', 'Sizing choices made for comfort instead of actual use', 'Changing usage patterns without governance updates', 'Monitoring that tracks usage but not decision-making']} rightItems={['Workload utilization and scheduling behavior', 'Environment sprawl across subscriptions and resource groups', 'Policy coverage, tagging, and ownership assignment', 'Commitment, reservation, and platform-fit opportunities']} />
    </PageSection>
    <PageSection kicker="Waste" title="Common waste patterns" description="Optimization becomes more effective when the most likely waste patterns are identified before broad changes are made.">
      <div className="pillar-grid">{['Idle non-production resources', 'Overprovisioned compute and storage', 'Duplicate environments and forgotten test assets', 'Missing governance around ownership and review'].map((item) => <article key={item} className="pillar-card"><p>{item}</p></article>)}</div>
    </PageSection>
    <PageSection kicker="Assessment" title="Cost optimization assessment" description="A good assessment turns resource-level data into an understandable plan with priorities and owners.">
      <div className="pillar-grid">{['Current-state spend review', 'Resource utilization analysis', 'Waste pattern identification', 'Prioritized recommendations with implementation order'].map((item) => <article key={item} className="pillar-card"><p>{item}</p></article>)}</div>
    </PageSection>
    <PageSection kicker="Control" title="Governance and monitoring" description="Cost control should be reinforced through operational habits and monitoring, not just a one-time cleanup.">
      <div className="pillar-grid">{['Budget visibility and alerting', 'Ownership and tagging standards', 'Review cadences for spend and utilization', 'Guardrails that prevent avoidable waste from returning'].map((item) => <article key={item} className="pillar-card"><p>{item}</p></article>)}</div>
    </PageSection>
    <PageSection kicker="Strategies" title="Azure cost reduction strategies" description="The goal is not cost cutting at any cost. The goal is to remove waste and align spend with actual business value.">
      <div className="pillar-grid">{['Right-size and schedule resources', 'Tune environments to expected usage patterns', 'Improve lifecycle management and cleanup', 'Use governance to reduce drift and duplication'].map((item) => <article key={item} className="pillar-card"><p>{item}</p></article>)}</div>
    </PageSection>
    <PageSection kicker="Cadence" title="Ongoing optimization" description="The best savings are the ones that stay in place. That requires a cadence of review and action.">
      <div className="pillar-grid">{['Monthly or quarterly spend reviews', 'Operational ownership for remediation', 'Trend tracking by workload and environment', 'A repeatable process for approving exceptions'].map((item) => <article key={item} className="pillar-card"><p>{item}</p></article>)}</div>
    </PageSection>
    <PageSection kicker="Related" title="Related service" description="Cost control is easiest to build in while the platform is changing.">
      <p className="section-description">See <Link to="/azure-migration-modernization">Azure migration and modernization</Link> for cost control during migration.</p>
    </PageSection>
    <FaqSection faqs={faqsByPath['/azure-cost-optimization']} />
    <PillarCTA title="Request an Azure Cost Review" description="If your Azure bill has grown faster than expected, start with a review that identifies the highest-value opportunities to reduce waste." primaryAction={{ label: 'Contact us', href: CONTACT_HREF }} secondaryAction={{ label: 'Request an Azure Cost Review', href: CONTACT_HREF }} />
  </>
);