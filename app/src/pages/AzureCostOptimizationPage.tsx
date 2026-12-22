import { Link } from 'react-router-dom';
import PageHero from '../components/PageHero';
import type { TopicId } from '../site/contactContract';
import FaqSection from '../components/FaqSection';
import { faqsByPath } from '../content/faqs';
import { RESPONSE_PROMISE } from '../content/offers';
import { FitList, OfferCallout, PageSection, PillarCTA, TwoColumnList } from './PageComponents';

const TOPIC: TopicId = 'cost-optimization';
const CONTACT_HREF = `/contact?topic=${TOPIC}`;

const handover = [
  'A spend analysis by subscription, resource group and workload, so you can see where the money goes',
  'Waste findings ranked by savings: idle non-production resources, oversized compute and storage, forgotten test assets',
  'A cost-control plan with reservation and commitment options, scheduling and cleanup, each with an owner',
  'Tagging and ownership standards, Azure Policy and budget alerts, ready to apply in your tenant',
  'A review cadence your finance and engineering leads can run themselves, written down in your wiki',
];

const steps = [
  {
    title: '1. Get read access',
    body: 'You grant read-only access to the subscriptions in scope. We change nothing in your environment during the review.',
  },
  {
    title: '2. Analyze the spend',
    body: 'We trace cost to workloads and owners, check utilization, and flag orphaned and duplicated resources.',
  },
  { title: '3. Rank and plan', body: 'We rank findings by savings against effort and risk, then write the cost-control plan with owners.' },
  { title: '4. Review together', body: 'We walk your team through the findings and agree who owns each fix.' },
];

export const AzureCostOptimizationPage = () => (
  <>
    <PageHero
      image="/images/services/azure-cost-optimization.webp"
      eyebrow="FinOps"
      title="Find out why your Azure bill keeps growing and stop it."
      description="We review your Azure spend, rank the waste by what it saves, and give you a plan with owners. Savings stay in place because tagging, budgets and review habits go in with them."
      primaryAction={{ label: 'Request an Azure Cost Review', href: CONTACT_HREF }}
      secondaryAction={{ label: 'See the Azure Cost Review', href: '/pricing#azure-cost-review', variant: 'secondary' }}
    />
    <PageSection
      kicker="Problems we fix"
      title="Spend drifts when nobody owns it"
      description="Azure cost growth usually has a few common causes. They are easy to find once someone looks at the environment with the right questions."
    >
      <TwoColumnList
        leftTitle="What you are seeing"
        rightTitle="What changes"
        leftItems={[
          'Resources left running after a project ended',
          'Compute and storage sized for comfort rather than actual use',
          'Subscriptions and resource groups multiplying without clear owners',
          'Dashboards that report usage but never lead to a decision',
        ]}
        rightItems={[
          'Idle and duplicate resources are listed, owned and removed on a schedule',
          'Right-sizing and scheduling based on measured utilization',
          'Every resource carries an owner tag, and policy enforces it',
          'Budgets and alerts reach the person who can act on them',
        ]}
      />
    </PageSection>
    <PageSection kicker="Fit" title="Is this the right engagement for you?">
      <FitList
        forYou={[
          'Your Azure invoice keeps rising and nobody can explain why',
          'You want findings ranked so you fix the biggest items first',
          'You are willing to give read-only access and name owners for follow-up',
          'You want a habit that lasts, not a one-time cleanup',
        ]}
        notForYou={['You want a reseller discount or a license deal', 'You expect savings to appear without anyone changing a resource']}
      />
    </PageSection>
    <PageSection
      kicker="Deliverables"
      title="What we build and hand over"
      description="The review produces documents and configuration you own, not a dashboard you rent."
    >
      <ul className="pillar-list">
        {handover.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </PageSection>
    <PageSection
      kicker="Process"
      title="How the engagement runs"
      description="A fixed-scope review that ends in a plan your team can act on."
    >
      <div className="pillar-grid">
        {steps.map((step) => (
          <article key={step.title} className="pillar-card">
            <h3>{step.title}</h3>
            <p>{step.body}</p>
          </article>
        ))}
      </div>
    </PageSection>
    <PageSection
      kicker="Start here"
      title="Start with the Azure Cost Review"
      description="It ends with a spend analysis, waste findings ranked by savings and a cost-control plan."
    >
      <OfferCallout offerId="azure-cost-review" />
    </PageSection>
    <PageSection kicker="Related" title="Related service">
      <p className="section-description">
        See <Link to="/azure-migration-modernization">Azure migration and modernization</Link> for cost control during migration.
      </p>
    </PageSection>
    <FaqSection faqs={faqsByPath['/azure-cost-optimization']} />
    <PillarCTA
      title="Ask for an Azure Cost Review"
      description={`Tell us roughly how many subscriptions you run and what the bill looks like, through the contact form. ${RESPONSE_PROMISE}`}
      primaryAction={{ label: 'Request an Azure Cost Review', href: CONTACT_HREF }}
    />
  </>
);
