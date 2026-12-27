import { Link } from 'react-router-dom';
import PageHero from '../components/PageHero';
import ActionLink from '../components/ActionLink';
import type { TopicId } from '../site/contactContract';
import MinistriesServed from '../components/MinistriesServed';
import FaqSection from '../components/FaqSection';
import { faqsByPath } from '../content/faqs';
import { RESPONSE_PROMISE, STEWARDSHIP_RATE } from '../content/offers';
import { FitList, OfferCallout, PageSection, PillarCTA, TwoColumnList } from './PageComponents';

const TOPIC: TopicId = 'ministries';
const CONTACT_HREF = `/contact?topic=${TOPIC}`;
const NONPROFIT_URL = 'https://www.microsoft.com/en-us/nonprofits';

const deliverables = [
  'A written review of your current tools, with what to simplify, what to secure and what to automate next.',
  'Safe data practices set up in your own tenant: multi-factor authentication, backups and a plain data policy for staff and volunteers.',
  'Donor, volunteer and event workflows built or repaired so follow-up stops depending on one person remembering.',
  'A check of which Microsoft nonprofit grants and discounts you qualify for.',
  'Runbooks and a handover session, so a volunteer or one staff member can keep it running.',
];

const steps = [
  {
    title: 'Listen to the mission',
    text: 'We learn how your staff and volunteers work, which tools they use and where work gets dropped.',
  },
  {
    title: 'Review and secure',
    text: 'We review your Microsoft setup, check the basics of access and backups, and rank what to fix first.',
  },
  {
    title: 'Scope the first fix',
    text: 'We scope and price the highest-value fix in your own tenant and repos, so your team knows the next step.',
  },
  { title: 'Hand it over', text: 'You receive runbooks, architecture decision records and a handover session, and you own the result.' },
];

export const ForMinistriesPage = () => (
  <>
    <PageHero
      image="/images/services/for-ministries.webp"
      eyebrow="Forward-deployed engineering for ministries"
      title="Dependable technology for ministries, with the stewardship of every dollar in mind."
      description={`We embed senior Azure and AI engineers, known as forward-deployed engineers, with lean ministry teams, working alongside your staff and volunteer IT. ${STEWARDSHIP_RATE}`}
      primaryAction={{ label: 'Talk to us about your ministry', href: CONTACT_HREF }}
      secondaryAction={{ label: 'See Diagnostic Sprint pricing', href: '/pricing#diagnostic-sprint', variant: 'secondary' }}
    />
    <PageSection
      kicker="Problems we fix"
      title="What lean ministry teams run into"
      description="Ministries often run on a few staff, volunteer IT and systems that grew one need at a time."
    >
      <TwoColumnList
        leftTitle="What we see"
        rightTitle="What changes"
        leftItems={[
          'Communication and tracking tools that do not talk to each other',
          'Volunteer scheduling that depends on manual follow-up',
          'Donor and contact data spread across spreadsheets',
          'Passwords shared, no multi-factor sign-in and no tested backup',
        ]}
        rightItems={[
          'One supportable set of tools with a named owner',
          'Reminders and handoffs that run without someone chasing them',
          'Donor and volunteer records in one place, with a clear data policy',
          'MFA, backups and access rules in place and written down',
        ]}
      />
    </PageSection>
    <MinistriesServed />
    <PageSection kicker="Fit" title="Is this for you?">
      <FitList
        forYou={[
          'You are a ministry or a faith-based nonprofit on Microsoft 365 or Azure',
          'Your IT is one staff member or a volunteer who needs senior help',
          'You want systems that staff and volunteers can actually use',
          'You want to know what is safe to automate, including with AI',
        ]}
        notForYou={[
          'You want us to resell Microsoft licenses, which we do not do',
          'You are looking for a large custom platform with no clear need',
        ]}
      />
    </PageSection>
    <PageSection
      kicker="Deliverables"
      title="What we build and hand over"
      description="Work happens in your repos and your Microsoft tenant, and you own it once invoices are paid."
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
      kicker="Microsoft nonprofit program"
      title="Grants and discounts"
      description="We check which Microsoft nonprofit grants and discounts you qualify for, then plan your setup around what you actually receive."
    >
      <p className="section-description">
        Eligibility and terms come from Microsoft, so we point you to the source and do not print amounts here.
      </p>
      <ActionLink label="Microsoft for Nonprofits" href={NONPROFIT_URL} variant="secondary" />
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
      <OfferCallout offerId="diagnostic-sprint" nonprofit />
    </PageSection>
    <PageSection
      kicker="Related"
      title="Related services"
      description="Ministries often need help with Microsoft 365 and Azure spend as well."
    >
      <p className="section-description">
        See <Link to="/microsoft-copilot-consulting">Microsoft Copilot consulting</Link> for a safe Copilot rollout, or{' '}
        <Link to="/azure-cost-optimization">Azure cost optimization</Link> to lower your Azure bill.
      </p>
    </PageSection>
    <FaqSection faqs={faqsByPath['/for-ministries']} />
    <PillarCTA
      title="Start with a Diagnostic Sprint"
      description={`Tell us about your ministry through the contact form. ${RESPONSE_PROMISE}`}
      primaryAction={{ label: 'Talk to us about your ministry', href: CONTACT_HREF }}
      secondaryAction={{ label: 'See pricing', href: '/pricing' }}
    />
  </>
);
