import PageHero from '../components/PageHero';
import { contactDrafts } from '../utils/contactDrafts';
import { buildFaqJsonLd, buildServiceJsonLd, SeoHead } from '../utils/seo';
import { FAQList, PageSection, PillarCTA, TwoColumnList } from './PageComponents';

const faqs = [
  {
    question: 'What makes Copilot projects fail?',
    answer: 'Most failures come from poor readiness, weak governance, missing enablement, or trying to launch without a defined business use case.',
  },
  {
    question: 'Do you help with Microsoft 365 Copilot readiness?',
    answer: 'Yes. The work includes readiness assessment, use case prioritization, governance review, and rollout planning for Microsoft 365 environments.',
  },
  {
    question: 'Do you provide training and adoption support?',
    answer: 'Yes. Training and enablement are part of the adoption strategy so the rollout moves beyond initial access and into measurable use.',
  },
  {
    question: 'Can you help with AI productivity planning?',
    answer: 'Yes. The goal is to identify where Copilot can reduce friction in daily work and where other automation patterns may be a better fit.',
  },
];

const jsonLd = [
  buildServiceJsonLd(
    'Microsoft Copilot Consulting',
    'Copilot consulting for Microsoft 365 organizations needing readiness, governance, adoption strategy, training, and productivity planning.',
    '/microsoft-copilot-consulting',
  ),
  buildFaqJsonLd('Microsoft Copilot Consulting', faqs),
];

export const MicrosoftCopilotConsultingPage = () => (
  <>
    <SeoHead
      title="Microsoft Copilot Consulting"
      description="Microsoft Copilot consulting for organizations that need readiness assessment, governance, adoption strategy, training, and practical AI productivity planning."
      canonicalPath="/microsoft-copilot-consulting"
      openGraphTitle="Microsoft Copilot Consulting"
      openGraphDescription="Copilot readiness, governance, adoption strategy, and enablement for Microsoft 365 organizations."
      jsonLd={jsonLd}
    />
    <PageHero
      eyebrow="Microsoft 365 Copilot"
      title="Microsoft Copilot consulting built around readiness, not assumptions."
      description="King David Consulting LLC helps organizations evaluate whether Copilot fits their environment, define the guardrails it needs, and support adoption in a way that people can actually use."
      primaryAction={{ label: 'Schedule a Copilot Readiness Assessment', href: contactDrafts.copilotConsulting }}
      secondaryAction={{ label: 'Visit the Contact page', href: '/contact', variant: 'secondary' }}
    />
    <PageSection kicker="Failure modes" title="Why Copilot projects fail" description="The tool is usually not the problem. The process around it is. Many rollouts fail because organizations skip the basic questions that govern trust and adoption.">
      <TwoColumnList
        leftTitle="Common failure patterns"
        rightTitle="What to fix first"
        leftItems={['No structured Copilot readiness assessment', 'Weak data and permission hygiene', 'No clarity on which users should get access first', 'Training that explains features but not real workflows']}
        rightItems={['Establish governance before broad rollout', 'Validate information architecture and access boundaries', 'Choose a pilot group with measurable work patterns', 'Define adoption success in terms of tasks completed, not curiosity']}
      />
    </PageSection>
    <PageSection kicker="Framework" title="Copilot readiness framework" description="King David Consulting uses a simple 3-step AI readiness framework to keep the work focused and practical.">
      <div className="pillar-grid">
        {['1. Assess AI Maturity', '2. Prioritize Use Cases', '3. Pilot and Validate'].map((item, index) => (
          <article key={item} className="pillar-card">
            <span className="pillar-index">0{index + 1}</span>
            <h3>{item}</h3>
            <p>Each step reduces uncertainty before the next investment decision.</p>
          </article>
        ))}
      </div>
    </PageSection>
    <PageSection kicker="Governance" title="Governance and security" description="Copilot needs a clear operating model. That means data permissions, content boundaries, and acceptable-use policies must be reviewed before broad adoption.">
      <div className="pillar-grid">
        {['Permission and identity review', 'Data classification and content boundaries', 'Policy guidance for user behavior and escalation', 'Risk review for regulated teams and executive users'].map((item) => (
          <article key={item} className="pillar-card"><p>{item}</p></article>
        ))}
      </div>
    </PageSection>
    <PageSection kicker="Use cases" title="Copilot use cases" description="The best use cases are the ones that remove friction from work people already do every day.">
      <div className="pillar-grid">
        {['Meeting preparation and follow-up', 'Document drafting and revision support', 'Internal knowledge discovery and summarization', 'Recurring operational communications'].map((item) => (
          <article key={item} className="pillar-card"><p>{item}</p></article>
        ))}
      </div>
    </PageSection>
    <PageSection kicker="Adoption" title="Copilot adoption strategy" description="Adoption works when the rollout is staged, measured, and supported by the right champions.">
      <div className="pillar-grid">
        {['Pilot with a focused user group', 'Capture feedback from real workflows', 'Refine prompts, policies, and training', 'Expand access only after the pilot proves value'].map((item) => (
          <article key={item} className="pillar-card"><p>{item}</p></article>
        ))}
      </div>
    </PageSection>
    <PageSection kicker="Enablement" title="Training and enablement" description="Training should reduce uncertainty and improve confidence. It should not be a generic feature tour.">
      <div className="pillar-grid">
        {['Role-based training plans', 'Prompting patterns for common workflows', 'Manager enablement for change adoption', 'Practical office-hours support during rollout'].map((item) => (
          <article key={item} className="pillar-card"><p>{item}</p></article>
        ))}
      </div>
    </PageSection>
    <PageSection kicker="Value" title="ROI and productivity" description="The business case should be grounded in time saved, work quality, and the removal of repetitive effort. Those are measurable even without exaggerated claims.">
      <div className="pillar-grid">
        {['Manual drafting and editing reduction', 'Faster retrieval of internal context', 'More consistent meeting and task follow-through', 'Better adoption when work patterns are explicit'].map((item) => (
          <article key={item} className="pillar-card"><p>{item}</p></article>
        ))}
      </div>
    </PageSection>
    <PageSection kicker="FAQ" title="Frequently asked questions" description="Questions from teams evaluating Microsoft Copilot adoption.">
      <FAQList items={faqs} />
    </PageSection>
    <PillarCTA
      title="Schedule a Copilot Readiness Assessment"
      description="If you are evaluating Microsoft 365 Copilot, start with readiness, use cases, and governance so the rollout is supportable from day one."
      primaryAction={{ label: 'Schedule a Copilot Readiness Assessment', href: contactDrafts.copilotConsulting }}
      secondaryAction={{ label: 'Explore AI agent work', href: '/ai-agent-development-azure' }}
    />
  </>
);