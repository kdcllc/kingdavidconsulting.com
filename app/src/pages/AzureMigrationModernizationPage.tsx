import { Link } from 'react-router-dom';
import PageHero from '../components/PageHero';
import EngagementWalkthrough from '../components/EngagementWalkthrough';
import RelatedPosts from '../components/RelatedPosts';
import type { TopicId } from '../site/contactContract';
import FaqSection from '../components/FaqSection';
import { faqsByPath } from '../content/faqs';
import { RESPONSE_PROMISE } from '../content/offers';
import { FitList, OfferCallout, PageSection, PillarCTA, TwoColumnList } from './PageComponents';

const TOPIC: TopicId = 'azure-migration';
const CONTACT_HREF = `/contact?topic=${TOPIC}`;

const handover = [
  'A landing zone in your tenant: management groups, subscriptions, networking and policy, deployed from code in your repo',
  'Identity and access design with least-privilege roles, and logging and alerting wired to people who own them',
  'A migration sequence per application: dependencies, cutover plan, rollback plan and post-cutover stabilization notes',
  'Tagging and ownership standards, plus budgets and alerts so cost stays visible from the first workload',
  'Runbooks, architecture decision records and a handover session so your team can run what we built',
];

export const AzureMigrationModernizationPage = () => (
  <>
    <PageHero
      image="/images/services/azure-migration-modernization.webp"
      eyebrow="Azure migration and modernization"
      title="Azure migration and modernization that keeps you in control."
      description="Our senior engineers work inside your repos, standups and Azure tenant. We design the landing zone, sequence the migration, cut workloads over and hand everything back to your team."
      primaryAction={{ label: 'Plan your Azure migration', href: CONTACT_HREF }}
      secondaryAction={{ label: 'See the Diagnostic Sprint', href: '/pricing#diagnostic-sprint', variant: 'secondary' }}
    />
    <PageSection
      kicker="Problems we fix"
      title="Migrations stall on decisions, not on tools"
      description="Most stuck Azure projects share a few symptoms. Here is what we see and what changes once an engineer owns the plan alongside you."
    >
      <TwoColumnList
        leftTitle="What you are seeing"
        rightTitle="What changes"
        leftItems={[
          'Servers and databases that are costly to keep and risky to touch',
          'No agreement on who owns cloud decisions between IT, operations and leadership',
          'Security and compliance reviews that arrive after the design is done',
          'A migration that began with a tool choice and has no target architecture',
        ]}
        rightItems={[
          'A written target architecture and migration order before anything moves',
          'Named owners for subscriptions, cost and access, recorded in policy and tags',
          'Security, identity and logging designed into the landing zone from day one',
          'Each cutover is rehearsed, with a rollback plan your team has seen',
        ]}
      />
    </PageSection>
    <PageSection kicker="Fit" title="Is this the right engagement for you?">
      <FitList
        forYou={[
          'You run on-premises or hosted workloads and have decided to move them to Azure',
          'You already started in Azure and the environment grew without a standard design',
          'You need security and governance that an auditor or insurer can read',
          'Your team can review pull requests and wants to run the result itself',
        ]}
        notForYou={[
          'You want a vendor to host and operate your estate indefinitely',
          'You are looking for license resale or a managed-services contract',
          'The decision to leave your current platform has not been made yet',
        ]}
      />
    </PageSection>
    <PageSection
      kicker="Deliverables"
      title="What we build and hand over"
      description="Everything lands in your repos and your tenant, so nothing depends on us staying."
    >
      <ul role="list" className="pillar-list">
        {handover.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <p className="section-description">
        Database, identity and network dependencies are reviewed before cutover. Application-level work is covered in our{' '}
        <Link to="/dotnet-modernization">.NET modernization services</Link>.
      </p>
    </PageSection>
    <EngagementWalkthrough path="/azure-migration-modernization" />
    <PageSection
      kicker="Start here"
      title="Start with the Diagnostic Sprint"
      description="It ends with current-state findings, a risk review and a scoped, priced next step, so you decide with real numbers."
    >
      <OfferCallout offerId="diagnostic-sprint" />
    </PageSection>
    <PageSection kicker="Related" title="Related services">
      <p className="section-description">
        <Link to="/azure-cost-optimization">Azure cost optimization services</Link> cover spend reviews, tagging and reservations beyond the
        migration itself.
      </p>
    </PageSection>
    <RelatedPosts path="/azure-migration-modernization" />
    <FaqSection faqs={faqsByPath['/azure-migration-modernization']} />
    <PillarCTA
      title="Tell us where the migration is stuck"
      description={`Share your current environment and the next decision you face through the contact form. ${RESPONSE_PROMISE}`}
      primaryAction={{ label: 'Plan your Azure migration', href: CONTACT_HREF }}
    />
  </>
);
