import { Link } from 'react-router-dom';
import PageHero from '../components/PageHero';
import type { TopicId } from '../site/contactContract';
import FaqSection from '../components/FaqSection';
import { faqsByPath } from '../content/faqs';
import { PageSection, PillarCTA, RoadmapFit, TwoColumnList } from './PageComponents';

const TOPIC: TopicId = 'azure-migration';
const CONTACT_HREF = `/contact?topic=${TOPIC}`;

export const AzureMigrationModernizationPage = () => (
  <>
    <PageHero
      image="/images/services/azure-migration-modernization.webp"
      eyebrow="Azure migration and modernization"
      title="Azure migration and modernization that builds a foundation for governance and responsible AI."
      description="King David Consulting LLC helps teams sequence migration, clarify architecture and operating-model decisions, and prepare their Azure environment for reliable delivery."
      primaryAction={{ label: 'Plan your Azure migration', href: CONTACT_HREF }}
      secondaryAction={{ label: 'Start an Azure use-case review', href: CONTACT_HREF, variant: 'secondary' }}
    />
    <RoadmapFit path="/azure-migration-modernization" />
    <PageSection
      kicker="Start with the decision"
      title="Azure modernization starts with the constraints that matter most"
      description="Strong modernization work makes the current estate, business priorities, delivery risks, and operating ownership explicit before teams commit to a migration path."
    >
      <TwoColumnList
        leftTitle="Common pressure points"
        rightTitle="What that means in practice"
        leftItems={[
          'Legacy infrastructure that is expensive to maintain',
          'Unclear cloud ownership between IT, operations, and leadership',
          'Security and compliance requirements that slow delivery',
          'Migrations that start with tools instead of business priorities',
        ]}
        rightItems={[
          'Projects stall because the target architecture is not defined early',
          'Cloud spend grows before governance catches up',
          'Teams adopt Azure services without a standard operating model',
          'AI opportunities are delayed because the foundation is not ready',
        ]}
      />
    </PageSection>
    <PageSection kicker="Services" title="Azure consulting services" description="Engagements are designed to reduce ambiguity and create a practical path from current state to a stable Azure operating model.">
      <div className="pillar-grid">
        {[
          'Azure architecture services for new builds and modernization work',
          'Azure migration planning and execution support',
          'Landing zone and governance design for scaling teams',
          'Security reviews, identity guidance, and access model planning',
        ].map((item) => (
          <article key={item} className="pillar-card">
            <h3>{item}</h3>
            <p>Each service is shaped around the business decision you need to make next, not a generic cloud checklist.</p>
          </article>
        ))}
      </div>
    </PageSection>
    <PageSection kicker="Modernization" title="Azure migration and modernization" description="Migration works best when it is sequenced around risk, dependencies, and business continuity. That is especially true for organizations with older applications and mixed infrastructure.">
      <p className="section-description">Application-level work is covered in our <Link to="/dotnet-modernization">.NET modernization services</Link>.</p>
      <div className="pillar-grid">
        {[
          'Application assessment and migration sequencing',
          '.NET modernization and platform fit analysis',
          'Database, identity, and network dependency review',
          'Operational cutover planning and post-migration stabilization',
        ].map((item) => (
          <article key={item} className="pillar-card"><p>{item}</p></article>
        ))}
      </div>
    </PageSection>
    <PageSection kicker="FinOps" title="Cost control during migration" description="Cloud cost control should be built into architecture and operations, not added after the budget is already strained.">
      <p className="section-description"><Link to="/azure-cost-optimization">Azure cost optimization services</Link> cover spend reviews beyond the migration itself.</p>
      <div className="pillar-grid">
        {[
          'Spend analysis and waste pattern review',
          'Resource right-sizing and scheduling opportunities',
          'Governance policies that prevent avoidable drift',
          'Monitoring and cost review cadences for leadership visibility',
        ].map((item) => (
          <article key={item} className="pillar-card"><p>{item}</p></article>
        ))}
      </div>
    </PageSection>
    <PageSection kicker="Security" title="Azure security and governance" description="Security should be part of the operating model from the start so teams can move faster without creating avoidable risk.">
      <div className="pillar-grid">
        {[
          'Identity and access design',
          'Policy, tagging, and subscription governance',
          'Logging, alerting, and audit readiness',
          'Practical guardrails for Azure AI services',
        ].map((item) => (
          <article key={item} className="pillar-card"><p>{item}</p></article>
        ))}
      </div>
    </PageSection>
    <PageSection kicker="AI" title="Azure AI integration" description="When AI is appropriate, it should be added to a stable cloud foundation with clear guardrails, human review, and measurable business value.">
      <div className="pillar-grid">
        {[
          'Use case selection and readiness review',
          'Azure OpenAI and workflow integration planning',
          'Responsible AI guardrails and observability',
          'Pilot design that tests business value before scale',
        ].map((item) => (
          <article key={item} className="pillar-card"><p>{item}</p></article>
        ))}
      </div>
    </PageSection>
    <PageSection kicker="Why work with us" title="Why King David Consulting" description="Clients work with King David Consulting LLC for practical, vendor-aware guidance that keeps the business outcome visible throughout the Azure project.">
      <div className="pillar-grid">
        {[
          'Experience across Azure architecture, modernization, and AI strategy',
          'A delivery style that values clarity over hype',
          'Support for decision-makers who need a roadmap they can defend',
          'A delivery approach that connects cloud decisions to measurable business outcomes',
        ].map((item) => (
          <article key={item} className="pillar-card"><p>{item}</p></article>
        ))}
      </div>
    </PageSection>
    <FaqSection faqs={faqsByPath['/azure-migration-modernization']} />
    <PillarCTA
      title="Start with the Azure decision in front of you"
      description="Share your current environment, priorities, and next decision. Send us a message through the contact form to talk it through."
      primaryAction={{ label: 'Plan your Azure migration', href: CONTACT_HREF }}
      secondaryAction={{ label: 'Start an Azure use-case review', href: CONTACT_HREF }}
    />
  </>
);