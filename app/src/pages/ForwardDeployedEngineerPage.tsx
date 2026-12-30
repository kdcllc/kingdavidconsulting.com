import { Link } from 'react-router-dom';
import FaqSection from '../components/FaqSection';
import PageHero from '../components/PageHero';
import {
  fdeDayToDay,
  fdeDefinition,
  fdeDoNotHireWhen,
  fdeFaqs,
  fdeHandoverChecklist,
  fdeHireWhen,
  fdeNotThis,
  fdePath,
  fdePricing,
} from '../content/fde';
import { PageSection, PillarCTA, TwoColumnList } from './PageComponents';
import './NewPages.css';

const BLOG = 'https://tech.kingdavidconsulting.com';

const reading = [
  { href: `${BLOG}/how-to-hire-a-forward-deployed-engineer`, label: 'How to hire a forward-deployed engineer' },
  {
    href: `${BLOG}/forward-deployed-engineer-microsoft-partner-consulting`,
    label: 'Forward-deployed engineers and Microsoft partner consulting',
  },
];

export const ForwardDeployedEngineerPage = () => (
  <>
    <PageHero
      eyebrow="Forward-deployed engineering"
      title="What is a forward-deployed engineer?"
      description="A senior engineer who works inside your repos, standups and Azure tenant, ships to production and hands it all over."
      primaryAction={{ label: 'Send us a message', href: '/contact' }}
      secondaryAction={{ label: 'Browse services', href: '/services', variant: 'secondary' }}
    />
    <PageSection className="new-page-prose" id="what" kicker="Definition" title="An engineer inside your team">
      {fdeDefinition.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
    </PageSection>
    <PageSection className="new-page-prose" id="day-to-day" kicker="The work" title="What they do day to day">
      <div className="pillar-grid">
        {fdeDayToDay.map((item) => (
          <article key={item.title} className="pillar-card">
            <h3>{item.title}</h3>
            <p>{item.text}</p>
          </article>
        ))}
      </div>
    </PageSection>
    <PageSection className="new-page-prose" id="when" kicker="Fit" title="When to hire one, and when not to">
      <TwoColumnList leftTitle="Hire one when" rightTitle="Do not hire one when" leftItems={fdeHireWhen} rightItems={fdeDoNotHireWhen} />
      <p>
        Weighing this against adding contractors? Read <Link to="/fde-vs-staff-augmentation">FDE vs staff augmentation</Link>.
      </p>
    </PageSection>
    <PageSection
      className="new-page-prose"
      id="path"
      kicker="Three steps"
      title="From first question to embedded engineer"
      description="Each step ends with a decision, so you can stop after any of them."
    >
      <div className="pillar-grid">
        {fdePath.map((item, index) => (
          <article key={item.offerId} className="pillar-card">
            <span className="pillar-index">0{index + 1}</span>
            <h3>{item.name}</h3>
            <p>
              <strong>{item.startingPrice}</strong> · {item.duration}
            </p>
            <p>{item.text}</p>
          </article>
        ))}
      </div>
      <p>
        The same path applies to <Link to="/ai-agent-development-azure">Azure AI agent development</Link> and{' '}
        <Link to="/azure-migration-modernization">Azure migration and modernization</Link>, and to the rest of our{' '}
        <Link to="/services">services</Link>.
      </p>
    </PageSection>
    <PageSection className="new-page-prose" id="handover" kicker="Handover" title="The handover checklist">
      <ul role="list" className="pillar-list">
        {fdeHandoverChecklist.map((item) => (
          <li key={item.title}>
            <strong>{item.title}:</strong> {item.text}
          </li>
        ))}
      </ul>
    </PageSection>
    <PageSection className="new-page-prose" id="not-fde" kicker="A short note" title="What FDE is not">
      <p>{fdeNotThis}</p>
    </PageSection>
    <PageSection className="new-page-prose" id="pricing" kicker="Pricing" title="How engagements are priced">
      <p>{fdePricing}</p>
      <p>
        <Link className="roadmap-fit-link" to="/pricing">
          See every starting price and term
        </Link>
      </p>
    </PageSection>
    <FaqSection faqs={fdeFaqs} />
    <PageSection className="new-page-prose" id="reading" kicker="Further reading" title="From our blog">
      <ul role="list" className="pillar-list">
        {reading.map((post) => (
          <li key={post.href}>
            <a href={post.href} target="_blank" rel="noopener noreferrer">
              {post.label}
              <span className="visually-hidden"> (opens in a new tab)</span>
            </a>
          </li>
        ))}
      </ul>
    </PageSection>
    <PillarCTA
      title="Describe the workflow you want in production"
      description="Send a short note about the problem and the systems involved. We reply with a clear next step."
      primaryAction={{ label: 'Send us a message', href: '/contact' }}
      secondaryAction={{ label: 'See pricing', href: '/pricing' }}
    />
  </>
);
