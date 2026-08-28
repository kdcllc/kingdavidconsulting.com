import PageHero from '../components/PageHero';
import { contactDrafts } from '../utils/contactDrafts';
import { buildFaqJsonLd, buildServiceJsonLd, SeoHead } from '../utils/seo';
import { FAQList, PageSection, PillarCTA, TwoColumnList } from './PageComponents';

const faqs = [
  {
    question: 'What does an Azure modernization engagement include?',
    answer:
      'Engagements begin with the current environment, business priorities, and delivery constraints. The work can then cover modernization sequencing, architecture, governance, cost control, security, and the data foundation for AI.',
  },
  {
    question: 'What is included in an Azure consulting engagement?',
    answer:
      'Engagements typically begin with an assessment of your current environment, then move into migration priorities, cost controls, security posture, architecture options, and an implementation plan.',
  },
  {
    question: 'Can you help with healthcare or regulated environments?',
    answer:
      'Yes. The work is structured around governance, access control, auditability, and practical delivery choices that matter in regulated environments.',
  },
  {
    question: 'Do you also advise on Azure AI adoption?',
    answer:
      'Yes. Azure consulting can include responsible AI integration, particularly where AI needs to fit into a broader modernization or automation plan.',
  },
];

const jsonLd = [
  buildServiceJsonLd(
    'Azure Migration and Modernization',
    'Microsoft Azure migration and modernization consulting for organizations that need architecture, governance, cost optimization, security, and AI-ready foundations.',
    '/azure-migration-modernization',
  ),
  buildFaqJsonLd('Azure Migration and Modernization', faqs),
];

export const AzureMigrationModernizationPage = () => (
  <>
    <SeoHead
      title="Azure Migration and Modernization"
      description="Azure migration and modernization consulting for organizations that need cloud architecture, security, cost optimization, governance, and an AI-ready foundation."
      canonicalPath="/azure-migration-modernization"
      openGraphTitle="Azure Migration and Modernization"
      openGraphDescription="Practical Azure migration, modernization, governance, cost optimization, and AI-ready architecture planning."
      jsonLd={jsonLd}
    />
    <PageHero
      eyebrow="Azure migration and modernization"
      title="Build an Azure foundation that supports modernization, governance, and responsible AI."
      description="King David Consulting LLC helps teams sequence migration, clarify architecture and operating-model decisions, and prepare their Azure environment for reliable delivery."
      primaryAction={{ label: 'Start an Azure use-case review', href: contactDrafts.azureConsulting }}
      secondaryAction={{ label: 'Start an inquiry', href: '/contact', variant: 'secondary' }}
    />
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
    <PageSection kicker="FinOps" title="Azure cost optimization" description="Cloud cost control should be built into architecture and operations, not added after the budget is already strained.">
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
    <PageSection kicker="FAQ" title="Frequently asked questions" description="Common questions from organizations exploring Azure migration and modernization.">
      <FAQList items={faqs} />
    </PageSection>
    <PillarCTA
      title="Start with the Azure decision in front of you"
      description="Share your current environment, priorities, and next decision. The inquiry creates a prepared email draft you control before sending."
      primaryAction={{ label: 'Start an Azure use-case review', href: contactDrafts.azureConsulting }}
      secondaryAction={{ label: 'Review services', href: '/services' }}
    />
  </>
);