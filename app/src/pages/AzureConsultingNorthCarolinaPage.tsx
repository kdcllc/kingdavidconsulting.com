import PageHero from '../components/PageHero';
import { contactDrafts } from '../utils/contactDrafts';
import { buildFaqJsonLd, buildServiceJsonLd, SeoHead } from '../utils/seo';
import { FAQList, PageSection, PillarCTA, TwoColumnList } from './PageComponents';

const faqs = [
  {
    question: 'Do you work with businesses outside Charlotte and Raleigh?',
    answer:
      'Yes. King David Consulting LLC works with organizations across North Carolina, including Sparta NC, Winston-Salem, Greensboro, and remote teams that want practical Azure guidance.',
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
    'Azure Consulting North Carolina',
    'Microsoft Azure consulting for North Carolina organizations needing architecture, migration, security, cost optimization, and AI integration support.',
    '/azure-consulting-north-carolina',
  ),
  buildFaqJsonLd('Azure Consulting North Carolina', faqs),
];

export const AzureConsultingNorthCarolinaPage = () => (
  <>
    <SeoHead
      title="Azure Consulting North Carolina"
      description="Azure consulting for North Carolina businesses that need cloud architecture, migration, security, cost optimization, modernization, and responsible Azure AI integration."
      canonicalPath="/azure-consulting-north-carolina"
      openGraphTitle="Azure Consulting North Carolina"
      openGraphDescription="Microsoft Azure consulting for North Carolina businesses across Sparta NC, Charlotte, Winston-Salem, Greensboro, and Raleigh."
      jsonLd={jsonLd}
    />
    <PageHero
      eyebrow="North Carolina Azure Consulting"
      title="Azure consulting that helps North Carolina businesses move with clarity, not guesswork."
      description="King David Consulting LLC helps SMBs, software companies, healthcare organizations, professional services firms, and nonprofits design, migrate, secure, and improve Azure environments with practical guidance that fits real operational constraints."
      primaryAction={{ label: 'Book an Azure Strategy Call', href: contactDrafts.azureConsulting }}
      secondaryAction={{ label: 'Contact page fallback', href: '/contact', variant: 'secondary' }}
    />
    <PageSection
      kicker="Local context"
      title="Azure challenges facing North Carolina businesses"
      description="Companies in Sparta NC, Charlotte, Winston-Salem, Greensboro, and Raleigh are often balancing growth, limited internal cloud capacity, and rising expectations for secure digital services."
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
          'Azure migration North Carolina planning and execution support',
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
          'Local awareness for North Carolina teams and remote delivery where needed',
        ].map((item) => (
          <article key={item} className="pillar-card"><p>{item}</p></article>
        ))}
      </div>
    </PageSection>
    <PageSection kicker="FAQ" title="Frequently asked questions" description="A few common questions from North Carolina organizations exploring Azure consulting.">
      <FAQList items={faqs} />
    </PageSection>
    <PillarCTA
      title="Book an Azure Strategy Call"
      description="If you need a practical Azure consultant in NC, start with a focused conversation about your current environment, priorities, and next decision."
      primaryAction={{ label: 'Book an Azure Strategy Call', href: contactDrafts.azureConsulting }}
      secondaryAction={{ label: 'Review services', href: '/services' }}
    />
  </>
);