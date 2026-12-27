import { Link } from 'react-router-dom';
import PageHero from '../components/PageHero';
import type { TopicId } from '../site/contactContract';
import FaqSection from '../components/FaqSection';
import { faqsByPath } from '../content/faqs';
import { RESPONSE_PROMISE } from '../content/offers';
import { FitList, OfferCallout, PageSection, PillarCTA, TwoColumnList } from './PageComponents';

const TOPIC: TopicId = 'copilot';
const CONTACT_HREF = `/contact?topic=${TOPIC}`;

const deliverables = [
  'A permissions and oversharing report that lists the sites, teams and libraries Copilot could surface to the wrong people, with the fix for each.',
  'A sensitivity-label and data-classification plan your admins can apply in your own Microsoft 365 tenant.',
  'An acceptable-use policy written for your staff, with an escalation path for when Copilot gets something wrong.',
  'A pilot plan for named roles, including the champions who test it first and the tasks they will measure.',
  'Role-based training outlines built on your real workflows rather than a generic feature tour.',
];

const steps = [
  {
    title: 'Review the tenant',
    text: 'We read your permissions, sharing links, labels and content boundaries with your admins, and list what Copilot would expose today.',
  },
  {
    title: 'Set the guardrails',
    text: 'We agree on label rules, acceptable use and who can see what, and we fix the highest-risk oversharing with your team.',
  },
  {
    title: 'Plan the pilot',
    text: 'We choose the roles, champions and tasks for a small first group, and decide how time saved will be measured.',
  },
  {
    title: 'Hand it over',
    text: 'We finish with runbooks, architecture decision records and a handover session so your admins run the rollout themselves.',
  },
];

export const MicrosoftCopilotConsultingPage = () => (
  <>
    <PageHero
      image="/images/services/microsoft-copilot-consulting.webp"
      eyebrow="Microsoft 365 Copilot"
      title="Roll out Microsoft 365 Copilot without exposing data you should not."
      description="Copilot shows people whatever they already have access to. We review your Microsoft 365 permissions, set guardrails, and plan a pilot for named roles, so the rollout is safe and people actually use it."
      primaryAction={{ label: 'Talk to us about Copilot', href: CONTACT_HREF }}
      secondaryAction={{ label: 'See Copilot Readiness Review pricing', href: '/pricing#copilot-readiness', variant: 'secondary' }}
    />
    <PageSection
      kicker="Problems we fix"
      title="Where Copilot rollouts go wrong"
      description="The tool is rarely the problem. The tenant and the plan around it are."
    >
      <TwoColumnList
        leftTitle="What we see"
        rightTitle="What changes"
        leftItems={[
          'Years of loose sharing mean Copilot can summarize files the person was never meant to read',
          'Nobody has decided which users get access first, so licenses go to whoever asks',
          'Training explains features but not the tasks people do every week',
          'No one can say whether Copilot saved any time',
        ]}
        rightItems={[
          'Oversharing is found and fixed before the first license is assigned',
          'A small group of named roles goes first, with champions who report back',
          'Training follows real workflows, by role',
          'Time saved on chosen tasks is measured before access expands',
        ]}
      />
    </PageSection>
    <PageSection kicker="Fit" title="Is this for you?">
      <FitList
        forYou={[
          'You run Microsoft 365 and are considering, or have just bought, Copilot licenses',
          'You worry that Copilot will surface files people should not see',
          'You want a pilot you can measure, not a company-wide switch-on',
          'You want your own admins to run it afterwards',
        ]}
        notForYou={[
          'You want us to resell Copilot licenses, which we do not do',
          'You are looking for a generic feature-tour training day',
          'You want a custom-built agent, which is a different service',
        ]}
      />
    </PageSection>
    <PageSection
      kicker="Deliverables"
      title="What we build and hand over"
      description="Everything lives in your Microsoft 365 tenant and your repos. You own it once invoices are paid."
    >
      <div className="pillar-grid">
        {deliverables.map((item) => (
          <article key={item} className="pillar-card">
            <p>{item}</p>
          </article>
        ))}
      </div>
    </PageSection>
    <PageSection
      kicker="Adoption"
      title="Champions, training and measuring time saved"
      description="Adoption works when the rollout is staged and someone owns it. We help you choose champions inside each role, write role-based training around their daily tasks, and agree up front how time saved will be counted: tasks completed, drafts avoided, follow-ups sent. Access expands only when the pilot shows it helps."
    >
      <p className="section-description">
        Our guardrails work covers permissions, sensitivity labels and acceptable use. The result is a rollout your security lead can sign
        off and your managers can explain.
      </p>
    </PageSection>
    <PageSection kicker="Process" title="How the engagement runs">
      <div className="pillar-grid">
        {steps.map((item, index) => (
          <article key={item.title} className="pillar-card">
            <span className="pillar-index">0{index + 1}</span>
            <h3>{item.title}</h3>
            <p>{item.text}</p>
          </article>
        ))}
      </div>
    </PageSection>
    <PageSection kicker="Starting point" title="Where to start">
      <OfferCallout offerId="copilot-readiness" />
    </PageSection>
    <PageSection
      kicker="Related"
      title="Related services"
      description="Copilot works best alongside purpose-built automation where a task needs more than a prompt."
    >
      <p className="section-description">
        Explore <Link to="/ai-agent-development-azure">Azure AI agent development</Link> for workflows that need tools, guardrails, and
        human review. Churches and nonprofits can see <Link to="/for-ministries">technology consulting for ministries</Link>.
      </p>
    </PageSection>
    <FaqSection faqs={faqsByPath['/microsoft-copilot-consulting']} />
    <PillarCTA
      title="Start with a Copilot Readiness Review"
      description={`Tell us about your Microsoft 365 setup through the contact form and we will scope the review. ${RESPONSE_PROMISE}`}
      primaryAction={{ label: 'Talk to us about Copilot', href: CONTACT_HREF }}
      secondaryAction={{ label: 'See pricing', href: '/pricing' }}
    />
  </>
);
