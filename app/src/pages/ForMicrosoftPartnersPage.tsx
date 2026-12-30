import { Link } from 'react-router-dom';
import FaqSection from '../components/FaqSection';
import PageHero from '../components/PageHero';
import { partnerFaqs, partnerIntro, partnerProcess, partnerServices, partnerWays } from '../content/partners';
import type { TopicId } from '../site/contactContract';
import { PageSection, PillarCTA } from './PageComponents';
import './NewPages.css';

const TOPIC: TopicId = 'other';
const CONTACT_HREF = `/contact?topic=${TOPIC}`;
const BLOG_POST = 'https://tech.kingdavidconsulting.com/forward-deployed-engineer-microsoft-partner-consulting';

export const ForMicrosoftPartnersPage = () => (
  <>
    <PageHero
      eyebrow="For Microsoft partners"
      title="Embedded engineers for Microsoft partners"
      description="For small partners whose clients ask for an engineer inside their team: we build, you keep the relationship."
      primaryAction={{ label: 'Talk about a client project', href: CONTACT_HREF }}
      secondaryAction={{ label: 'See pricing', href: '/pricing', variant: 'secondary' }}
    />
    <PageSection className="new-page-prose" id="why" kicker="The request" title="When a client asks for an engineer">
      {partnerIntro.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
      <p>
        New to the model? Read <Link to="/forward-deployed-engineer">what a forward-deployed engineer is</Link> or our post on{' '}
        <a href={BLOG_POST} target="_blank" rel="noopener noreferrer">
          forward-deployed engineers and Microsoft partner consulting
          <span className="visually-hidden"> (opens in a new tab)</span>
        </a>
        .
      </p>
    </PageSection>
    <PageSection className="new-page-prose" id="working-together" kicker="Working together" title="White-label and corp-to-corp">
      <div className="pillar-two-col">
        {partnerWays.map((item) => (
          <article key={item.title} className="pillar-card">
            <h3>{item.title}</h3>
            <p>{item.text}</p>
          </article>
        ))}
      </div>
    </PageSection>
    <PageSection className="new-page-prose" id="scoping-handover" kicker="How it runs" title="Scoping, delivery and handover">
      <div className="pillar-grid">
        {partnerProcess.map((item) => (
          <article key={item.title} className="pillar-card">
            <h3>{item.title}</h3>
            <p>{item.text}</p>
          </article>
        ))}
      </div>
    </PageSection>
    <PageSection className="new-page-prose" id="services" kicker="Services" title="Which services fit">
      <ul role="list" className="pillar-list">
        {partnerServices.map((service) => (
          <li key={service.path}>
            <Link to={service.path}>{service.label}</Link>: {service.fit}
          </li>
        ))}
      </ul>
    </PageSection>
    <FaqSection faqs={partnerFaqs} />
    <PillarCTA
      title="Have a client asking now?"
      description="Describe the request without client names. We will reply with whether it fits and what a first step would look like."
      primaryAction={{ label: 'Talk about a client project', href: CONTACT_HREF }}
      secondaryAction={{ label: 'See pricing', href: '/pricing' }}
    />
  </>
);
