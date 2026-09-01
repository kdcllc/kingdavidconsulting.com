import PageHero from '../components/PageHero';
import { contactDrafts } from '../utils/contactDrafts';
import { buildFaqJsonLd, buildServiceJsonLd, SeoHead } from '../utils/seo';
import { FAQList, PageSection, PillarCTA, TwoColumnList } from './PageComponents';

const faqs = [
  { question: 'Why do Azure costs increase over time?', answer: 'Costs often rise because resources are left running, environments are overprovisioned, governance is weak, or usage grows without review and optimization.' },
  { question: 'Do you help reduce Azure spend without hurting reliability?', answer: 'Yes. Cost work should be tied to workload behavior, operational needs, and governance so savings do not create unnecessary risk.' },
  { question: 'Is this a one-time audit or ongoing service?', answer: 'It can be either. Many organizations start with a cost review and then move into ongoing monitoring and optimization cadences.' },
  { question: 'Can you help with Azure cost management and spend analysis?', answer: 'Yes. The engagement can include spend analysis, common waste pattern detection, governance improvements, and action-oriented recommendations.' },
];

const jsonLd = [
  buildServiceJsonLd(
    'Azure Cost Optimization',
    'Azure cost optimization services for organizations that want to reduce spend, improve governance, and build ongoing cost control into operations.',
    '/azure-cost-optimization',
  ),
  buildFaqJsonLd('Azure Cost Optimization', faqs),
];

export const AzureCostOptimizationPage = () => (
  <>
    <SeoHead title="Azure Cost Optimization" description="Azure cost optimization services for organizations that need spend analysis, waste reduction, governance improvements, and ongoing cloud cost control." canonicalPath="/azure-cost-optimization" openGraphTitle="Azure Cost Optimization" openGraphDescription="Reduce Azure costs with a practical review of waste patterns, governance, and ongoing optimization." jsonLd={jsonLd} />
    <PageHero eyebrow="FinOps" title="Azure cost optimization that focuses on spend, governance, and operational discipline." description="King David Consulting LLC helps organizations identify why Azure spend is increasing, where waste patterns are hiding, and how to build a more sustainable cost management rhythm without harming the workload." primaryAction={{ label: 'Request an Azure Cost Review', href: contactDrafts.costOptimization }} secondaryAction={{ label: 'Visit the Contact page', href: '/contact', variant: 'secondary' }} />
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
    <PageSection kicker="FAQ" title="Frequently asked questions" description="Common questions from organizations looking to reduce Azure costs.">
      <FAQList items={faqs} />
    </PageSection>
    <PillarCTA title="Request an Azure Cost Review" description="If your Azure bill has grown faster than expected, start with a review that identifies the highest-value opportunities to reduce waste." primaryAction={{ label: 'Request an Azure Cost Review', href: contactDrafts.costOptimization }} secondaryAction={{ label: 'See Azure migration services', href: '/azure-migration-modernization' }} />
  </>
);