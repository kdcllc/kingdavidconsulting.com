import { useState } from 'react';
import { Link } from 'react-router-dom';
import FaqSection from '../components/FaqSection';
import PageHero from '../components/PageHero';
import { faqsByPath } from '../content/faqs';
import { readinessStages, ROADMAP_SOURCE, valueDrivers } from '../content/roadmap';
import type { TopicId } from '../site/contactContract';
import { siteRoutes } from '../site/routes';
import { OfferCallout, PageSection, PillarCTA } from './PageComponents';

const TOPIC: TopicId = 'ai-strategy';
const CONTACT_HREF = `/contact?topic=${TOPIC}`;

const routeTitles = new Map(siteRoutes.map((route) => [route.path, route.title]));

const statementId = (stageId: string, index: number) => `${stageId}-${index}`;

const suggestStage = (selected: ReadonlySet<string>) => {
  let bestIndex = 0;
  let bestCount = 0;
  let tied = false;
  readinessStages.forEach((stage, stageIndex) => {
    const count = stage.signals.filter((_, i) => selected.has(statementId(stage.id, i))).length;
    // Ties favor the earlier stage so the suggestion stays conservative.
    if (count > bestCount) {
      bestCount = count;
      bestIndex = stageIndex;
      tied = false;
    } else if (count > 0 && count === bestCount) {
      tied = true;
    }
  });
  return { index: bestIndex, count: bestCount, tied };
};

const StageSelfCheck = () => {
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());

  const toggle = (id: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const { index, count, tied } = suggestStage(selected);
  const totalSelected = selected.size;
  const current = readinessStages[index];
  const next = readinessStages[index + 1];

  return (
    <div className="roadmap-selfcheck">
      <div className="roadmap-selfcheck-groups">
        {readinessStages.map((stage) => (
          <fieldset key={stage.id} className="roadmap-selfcheck-group">
            <legend>{stage.name}</legend>
            {stage.signals.map((signal, i) => {
              const id = statementId(stage.id, i);
              return (
                <label key={id} className="roadmap-selfcheck-option" htmlFor={`selfcheck-${id}`}>
                  <input
                    id={`selfcheck-${id}`}
                    type="checkbox"
                    checked={selected.has(id)}
                    onChange={() => toggle(id)}
                  />
                  <span>{signal}</span>
                </label>
              );
            })}
          </fieldset>
        ))}
      </div>
      <div className="roadmap-selfcheck-result" data-testid="selfcheck-result">
        <span className="section-kicker">Suggested current stage</span>
        <div aria-live="polite" aria-atomic="true">
          <p className="roadmap-selfcheck-stage">{current.name}</p>
          <p>
            {count === 0
              ? 'Tick the statements that sound like your organization. Until then, Exploring is the natural place to begin.'
              : `You selected ${totalSelected} statement${totalSelected === 1 ? '' : 's'}; ${count} match${count === 1 ? 'es' : ''} ${current.name}.${tied ? ' Ties go to the earlier stage.' : ''}`}
          </p>
        </div>
        <p>
          <strong>Next step:</strong> {current.howWeHelp}
        </p>
        {next ? <p className="roadmap-selfcheck-next">After that, the focus moves toward {next.name}.</p> : null}
        <Link className="cta-button" to={CONTACT_HREF}>
          Start a strategy conversation
        </Link>
      </div>
    </div>
  );
};

export const AIStrategyRoadmapPage = () => (
  <>
    <PageHero
      eyebrow="AI strategy roadmap"
      title="A five-stage AI strategy roadmap for organizations that want results, not experiments."
      description="This is a free self-assessment framework. Find where your organization stands today, see which of five value drivers needs attention first, and leave with a sequenced next step you can act on."
      primaryAction={{ label: 'Start a strategy conversation', href: CONTACT_HREF }}
      secondaryAction={{ label: 'Browse services', href: '/services', variant: 'secondary' }}
    />
    <figure className="roadmap-illustration container">
      <img
        src="/images/roadmap-path.webp"
        alt="A stone path rising across five terraces, each marked by a lantern, toward a sunlit city wall: the five readiness stages."
        width={1600}
        height={600}
        loading="lazy"
        decoding="async"
      />
    </figure>
    {readinessStages.map((stage, index) => (
      <PageSection
        key={stage.id}
        id={stage.id}
        kicker={`Stage ${index + 1}`}
        title={stage.name}
        description="You are likely here if:"
      >
        <div className="pillar-two-col">
          <article className="pillar-card">
            <h3>Signals</h3>
            <ul className="pillar-list">
              {stage.signals.map((signal) => (
                <li key={signal}>{signal}</li>
              ))}
            </ul>
          </article>
          <article className="pillar-card">
            <h3>How King David Consulting LLC helps</h3>
            <p>{stage.howWeHelp}</p>
            <ul className="roadmap-link-list">
              {stage.relatedServicePaths.map((path) => (
                <li key={path}>
                  <Link to={path}>{routeTitles.get(path) ?? path}</Link>
                </li>
              ))}
            </ul>
          </article>
        </div>
      </PageSection>
    ))}
    <PageSection
      id="value-drivers"
      kicker="Value drivers"
      title="Five drivers behind successful AI adoption"
      description="Whatever your stage, progress depends on these five areas moving together."
    >
      <div className="pillar-grid">
        {valueDrivers.map((driver, index) => (
          <article key={driver.id} className="pillar-card">
            <span className="pillar-index">0{index + 1}</span>
            <h3>{driver.name}</h3>
            <p>{driver.summary}</p>
            <ul className="roadmap-link-list">
              {driver.relatedServicePaths.map((path) => (
                <li key={path}>
                  <Link to={path}>{routeTitles.get(path) ?? path}</Link>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </PageSection>
    <PageSection
      id="self-check"
      kicker="Self-check"
      title="Where are you today?"
      description="Select every statement that sounds like your organization. The suggestion updates as you go and nothing leaves your browser."
    >
      <StageSelfCheck />
    </PageSection>
    <PageSection
      id="turn-stage-into-plan"
      kicker="Next step"
      title="Turn your stage into a plan"
      description="The framework is free to use. When you want a scoped and priced next step, the Diagnostic Sprint turns your stage into a plan."
    >
      <OfferCallout offerId="diagnostic-sprint" />
    </PageSection>
    <FaqSection faqs={faqsByPath['/ai-strategy-roadmap']} />
    <section className="pillar-section roadmap-source">
      <div className="container">
        <h2 className="section-title section-title--left">Source and attribution</h2>
        <p>
          The five readiness stages and five value drivers follow the framework in{' '}
          {ROADMAP_SOURCE.url ? (
            <a href={ROADMAP_SOURCE.url} target="_blank" rel="noopener noreferrer">
              {ROADMAP_SOURCE.title}
              <span className="visually-hidden"> (opens in a new tab)</span>
            </a>
          ) : (
            <cite>{ROADMAP_SOURCE.title}</cite>
          )}
          , published by {ROADMAP_SOURCE.publisher}. All explanations on this page are written in our own words and describe how
          King David Consulting LLC applies the framework.
        </p>
      </div>
    </section>
    <PillarCTA
      title="Talk through your stage"
      description="Send us your self-check result and we will reply with a clear next step for your organization."
      primaryAction={{ label: 'Send us a message', href: CONTACT_HREF }}
      secondaryAction={{ label: 'See pricing', href: '/pricing' }}
    />
  </>
);

export default AIStrategyRoadmapPage;
