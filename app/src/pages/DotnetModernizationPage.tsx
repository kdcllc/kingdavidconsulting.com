import { Link } from 'react-router-dom';
import PageHero from '../components/PageHero';
import EngagementWalkthrough from '../components/EngagementWalkthrough';
import RelatedPosts from '../components/RelatedPosts';
import type { TopicId } from '../site/contactContract';
import FaqSection from '../components/FaqSection';
import { faqsByPath } from '../content/faqs';
import { RESPONSE_PROMISE } from '../content/offers';
import { FitList, OfferCallout, PageSection, PillarCTA, TwoColumnList } from './PageComponents';

const TOPIC: TopicId = 'dotnet-modernization';
const CONTACT_HREF = `/contact?topic=${TOPIC}`;

const handover = [
  'Your application moved from .NET Framework to modern .NET in your repository, in reviewable increments rather than one large rewrite',
  'Automated build, test and deployment pipelines with predictable approvals and environment configuration kept out of code',
  'Managed identity, secret and certificate handling that replaces passwords in config files',
  'Logging, metrics and diagnostics so the next production incident is easier to trace',
  'Runbooks, architecture decision records and a handover session so your developers can carry on without us',
];

const SUPPORT_POLICY_URL = 'https://dotnet.microsoft.com/en-us/platform/support/policy/dotnet-core';

export const DotnetModernizationPage = () => (
  <>
    <PageHero
      image="/images/services/dotnet-modernization.webp"
      eyebrow="Modernization"
      title="Modernize your .NET Framework application without a blind rewrite."
      description="Our senior .NET engineers work in your repository, upgrade the application in steps your team can review, and fix the release process that slows every change."
      primaryAction={{ label: 'Talk to us about your .NET app', href: CONTACT_HREF }}
      secondaryAction={{ label: 'See the Diagnostic Sprint', href: '/pricing#diagnostic-sprint', variant: 'secondary' }}
    />
    <PageSection
      kicker="Problems we fix"
      title="Legacy .NET is cheap to keep until it is not"
      description="Older applications often keep working longer than they should. The cost shows up in maintenance, security and slow releases."
    >
      <TwoColumnList
        leftTitle="What you are seeing"
        rightTitle="What changes"
        leftItems={[
          'Only one or two people understand how the application builds and deploys',
          'A .NET Framework version that no longer gets the security updates you need',
          'Releases that take a weekend and break something nobody tested',
          'Architecture that prevents you from using managed Azure services',
        ]}
        rightItems={[
          'Knowledge moves into pipelines, tests and written decisions in your repo',
          'A supported modern .NET runtime with a dependency list you can audit',
          'Automated build and test with a deployment you can repeat on a Tuesday',
          'Hosting that fits the workload, with identity and secrets handled by the platform',
        ]}
      />
    </PageSection>
    <PageSection kicker="Targets" title="What we modernize, and what we move to">
      <p className="section-description">
        Typical starting points are .NET Framework applications, ASP.NET Web Forms front ends and WCF services. The usual destination is
        .NET 10. Support for .NET 8 and .NET 9 ended on November 10, 2026, so applications on those versions need an upgrade too; see the{' '}
        <a href={SUPPORT_POLICY_URL}>.NET support policy</a>.
      </p>
    </PageSection>
    <PageSection kicker="Fit" title="Is this the right engagement for you?">
      <FitList
        forYou={[
          'You own a business-critical .NET Framework application and cannot take it offline for a rewrite',
          'Your team can review code and wants to learn the new patterns while we build',
          'You want hosting, DevOps and security improved together, not as three projects',
        ]}
        notForYou={[
          'You want the application replaced by a packaged product',
          'You need a large offshore team to run a multi-year program',
          'The application is being retired within the year',
        ]}
      />
    </PageSection>
    <PageSection
      kicker="Deliverables"
      title="What we build and hand over"
      description="All work happens in your repositories, build system and Azure tenant."
    >
      <ul role="list" className="pillar-list">
        {handover.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </PageSection>
    <EngagementWalkthrough path="/dotnet-modernization" />
    <PageSection
      kicker="Start here"
      title="Start with the Diagnostic Sprint"
      description="It ends with findings on your codebase, an architecture and risk review, and a scoped and priced next step."
    >
      <OfferCallout offerId="diagnostic-sprint" />
    </PageSection>
    <PageSection kicker="Related" title="Related services">
      <p className="section-description">
        See <Link to="/azure-migration-modernization">Azure migration and modernization</Link> for landing zone, governance and migration
        sequencing support. If running costs are the concern after the move, see{' '}
        <Link to="/azure-cost-optimization">Azure cost optimization</Link>.
      </p>
    </PageSection>
    <RelatedPosts path="/dotnet-modernization" />
    <FaqSection faqs={faqsByPath['/dotnet-modernization']} />
    <PillarCTA
      title="Send us the application that worries you"
      description={`Tell us what it does, how it is hosted and what hurts, through the contact form. ${RESPONSE_PROMISE}`}
      primaryAction={{ label: 'Talk to us about your .NET app', href: CONTACT_HREF }}
    />
  </>
);
