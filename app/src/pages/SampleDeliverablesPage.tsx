import { Link } from 'react-router-dom';
import PageHero from '../components/PageHero';
import { TEMPLATE_LABEL, deliverableTemplates, deliverablesIntro } from '../content/deliverables';
import { PageSection, PillarCTA } from './PageComponents';
import './NewPages.css';

export const SampleDeliverablesPage = () => (
  <>
    <PageHero
      eyebrow="Sample deliverables"
      title="Sample deliverables you can copy and use"
      description="Blank templates that show the shape of what an engagement hands over. Use them with your own team, with or without us."
      primaryAction={{ label: 'Send us a message', href: '/contact' }}
      secondaryAction={{ label: 'Browse services', href: '/services', variant: 'secondary' }}
    />
    <PageSection className="new-page-prose" id="templates" kicker="How to use them" title="What these templates are">
      {deliverablesIntro.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
    </PageSection>
    {deliverableTemplates.map((template) => (
      <PageSection
        className="new-page-prose"
        key={template.id}
        id={template.id}
        kicker={TEMPLATE_LABEL}
        title={template.name}
        description={template.intro}
      >
        <div className="pillar-two-col">
          {template.outline.map((part) => (
            <article key={part.heading} className="pillar-card">
              <h3>{part.heading}</h3>
              <ul role="list" className="pillar-list">
                {part.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
        <p>
          Related service: <Link to={template.servicePath}>{template.serviceLabel}</Link>
        </p>
      </PageSection>
    ))}
    <PillarCTA
      title="Want one of these filled in?"
      description="Tell us which document you need and what it should cover, and we will reply with a clear next step."
      primaryAction={{ label: 'Send us a message', href: '/contact' }}
      secondaryAction={{ label: 'See pricing', href: '/pricing' }}
    />
  </>
);
