import { Link } from 'react-router-dom';
import PageHero from '../components/PageHero';
import type { TopicId } from '../site/contactContract';
import FaqSection from '../components/FaqSection';
import { faqsByPath } from '../content/faqs';
import { PageSection, PillarCTA, RoadmapFit, TwoColumnList } from './PageComponents';

const TOPIC: TopicId = 'copilot';
const CONTACT_HREF = `/contact?topic=${TOPIC}`;

export const MicrosoftCopilotConsultingPage = () => (
  <>
    <PageHero
      image="/images/services/microsoft-copilot-consulting.webp"
      eyebrow="Microsoft 365 Copilot"
      title="Microsoft Copilot consulting built around readiness, not assumptions."
      description="King David Consulting LLC helps organizations evaluate whether Copilot fits their environment, define the guardrails it needs, and support adoption in a way that people can actually use."
      primaryAction={{ label: 'Contact us about Copilot', href: CONTACT_HREF }}
      secondaryAction={{ label: 'Schedule a Copilot Readiness Assessment', href: CONTACT_HREF, variant: 'secondary' }}
    />
    <RoadmapFit path="/microsoft-copilot-consulting" />
    <PageSection kicker="Failure modes" title="Why Copilot projects fail" description="The tool is usually not the problem. The process around it is. Many rollouts fail because organizations skip the basic questions that govern trust and adoption.">
      <TwoColumnList
        leftTitle="Common failure patterns"
        rightTitle="What to fix first"
        leftItems={['No structured Copilot readiness assessment', 'Weak data and permission hygiene', 'No clarity on which users should get access first', 'Training that explains features but not real workflows']}
        rightItems={['Establish governance before broad rollout', 'Validate information architecture and access boundaries', 'Choose a pilot group with measurable work patterns', 'Define adoption success in terms of tasks completed, not curiosity']}
      />
    </PageSection>
    <PageSection kicker="Engagement" title="Copilot engagement steps" description="A Copilot engagement moves through three steps that carry an organization along the readiness stages shown above.">
      <div className="pillar-grid">
        {[
          { title: 'Assess AI Maturity', text: 'We review your data, permissions, and current habits to see how ready your environment is for Copilot.' },
          { title: 'Prioritize Use Cases', text: 'We rank candidate tasks by effort saved and risk, then choose the few worth trying first.' },
          { title: 'Pilot and Validate', text: 'A small group tests the chosen tasks, and the results decide whether access expands.' },
        ].map((item, index) => (
          <article key={item.title} className="pillar-card">
            <span className="pillar-index">0{index + 1}</span>
            <h3>{item.title}</h3>
            <p>{item.text}</p>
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
    <PageSection kicker="Related" title="Related service" description="Copilot works best alongside purpose-built automation where a task needs more than a prompt.">
      <p className="section-description">Explore <Link to="/ai-agent-development-azure">Azure AI agent development</Link> for workflows that need tools, guardrails, and human review.</p>
    </PageSection>
    <FaqSection faqs={faqsByPath['/microsoft-copilot-consulting']} />
    <PillarCTA
      title="Schedule a Copilot Readiness Assessment"
      description="If you are evaluating Microsoft 365 Copilot, start with readiness, use cases, and governance so the rollout is supportable from day one."
      primaryAction={{ label: 'Contact us about Copilot', href: CONTACT_HREF }}
      secondaryAction={{ label: 'Schedule a Copilot Readiness Assessment', href: CONTACT_HREF }}
    />
  </>
);