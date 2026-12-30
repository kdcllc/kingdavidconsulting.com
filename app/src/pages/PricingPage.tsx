import { Link } from 'react-router-dom';
import Contact from '../components/Contact';
import FaqSection from '../components/FaqSection';
import Offers from '../components/Offers';
import PageHero from '../components/PageHero';
import ActionLink from '../components/ActionLink';
import { ENGAGEMENT_TERMS, RESPONSE_PROMISE, STEWARDSHIP_RATE } from '../content/offers';
import { faqsByPath } from '../content/faqs';
import { PageSection, PillarCTA } from './PageComponents';

const PRICE_FACTORS = [
  { title: 'Scope', detail: 'How much we are asked to review, build or hand over.' },
  { title: 'Systems', detail: 'How many applications, subscriptions and integrations are involved.' },
  { title: 'Data', detail: 'How much data the work touches and how sensitive it is.' },
  { title: 'Team size', detail: 'How many people we work alongside and coordinate with.' },
];

export function PricingPage() {
  return (
    <>
      <PageHero
        eyebrow="Pricing"
        title="Pricing you can plan around before you get in touch."
        description="Every price is a starting point. The scope, systems, data and team size involved set the final number, and we confirm it in writing before work begins."
        primaryAction={{ label: 'Start a conversation', href: '/contact' }}
      />
      <PageSection
        kicker="Offers"
        title="What it costs to start"
        description="Each way to work with us has a starting price, a duration and a defined set of deliverables."
      >
        <Offers variant="full" headingLevel={3} />
      </PageSection>
      <PageSection
        kicker="Stewardship"
        title="Stewardship rate for ministries"
        description="We bring the same embedded engineering to ministries and faith-based nonprofits at a reduced rate."
      >
        <article className="pillar-card">
          <p>{STEWARDSHIP_RATE}</p>
          <ActionLink label="See how we serve ministries" href="/for-ministries" variant="secondary" />
        </article>
      </PageSection>
      <PageSection
        id="terms"
        kicker="Terms"
        title="Engagement terms"
        description="Our commitments on ownership, handover and independence, plus how you can end a retainer."
      >
        <div className="pillar-grid">
          {ENGAGEMENT_TERMS.map((term) => (
            <article key={term.id} className="pillar-card">
              <h3>{term.title}</h3>
              <p>{term.detail}</p>
            </article>
          ))}
        </div>
      </PageSection>
      <PageSection
        kicker="Price"
        title="What changes the price"
        description="Starting prices move with the factors below, and we tell you which apply before you commit."
      >
        <div className="pillar-grid">
          {PRICE_FACTORS.map((factor) => (
            <article key={factor.title} className="pillar-card">
              <h3>{factor.title}</h3>
              <p>{factor.detail}</p>
            </article>
          ))}
        </div>
      </PageSection>
      <PageSection kicker="Compare" title="Before you choose">
        <p className="section-description">
          Compare <Link to="/fde-vs-staff-augmentation">forward-deployed engineering with staff augmentation and consulting</Link>. Our{' '}
          <Link to="/privacy">privacy notice</Link> explains what happens to the details you send.
        </p>
      </PageSection>
      <FaqSection faqs={faqsByPath['/pricing']} />
      <PillarCTA
        title="Tell us what you need and we will confirm a price."
        description={RESPONSE_PROMISE}
        primaryAction={{ label: 'Contact us', href: '/contact' }}
      />
      <Contact />
    </>
  );
}
