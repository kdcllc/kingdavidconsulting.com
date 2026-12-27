import { Link } from 'react-router-dom';
import ActionLink from '../components/ActionLink';
import { driversForPath, stagesForPath } from '../content/roadmap';
import { STEWARDSHIP_RATE, getOffer, type OfferId } from '../content/offers';

type SectionProps = {
  id?: string;
  kicker: string;
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
};

export const PageSection = ({ id, kicker, title, description, children, className = '' }: SectionProps) => (
  <section id={id} className={`pillar-section ${className}`.trim()}>
    <div className="container">
      <div className="pillar-section-header">
        <span className="section-kicker">{kicker}</span>
        <h2 className="section-title section-title--left">{title}</h2>
        {description ? <p className="section-description">{description}</p> : null}
      </div>
      {children}
    </div>
  </section>
);

type CTAProps = {
  title: string;
  description: string;
  primaryAction: { label: string; href: string };
  secondaryAction?: { label: string; href: string };
};

export const PillarCTA = ({ title, description, primaryAction, secondaryAction }: CTAProps) => (
  <section className="pillar-cta">
    <div className="container">
      <div className="pillar-cta-card">
        <div>
          <span className="section-kicker">Next step</span>
          <h2 className="pillar-cta-title">{title}</h2>
          <p className="pillar-cta-description">{description}</p>
        </div>
        <div className="pillar-cta-actions">
          <ActionLink label={primaryAction.label} href={primaryAction.href} />
          {secondaryAction ? <ActionLink label={secondaryAction.label} href={secondaryAction.href} variant="secondary" /> : null}
        </div>
      </div>
    </div>
  </section>
);

type TwoColumnListProps = {
  leftTitle: string;
  rightTitle: string;
  leftItems: string[];
  rightItems: string[];
};

export const TwoColumnList = ({ leftTitle, rightTitle, leftItems, rightItems }: TwoColumnListProps) => (
  <div className="pillar-two-col">
    <article className="pillar-card">
      <h3>{leftTitle}</h3>
      <ul role="list" className="pillar-list">
        {leftItems.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </article>
    <article className="pillar-card">
      <h3>{rightTitle}</h3>
      <ul role="list" className="pillar-list">
        {rightItems.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </article>
  </div>
);

type RoadmapFitProps = {
  path: string;
};

export const RoadmapFit = ({ path }: RoadmapFitProps) => {
  const stages = stagesForPath(path);
  const drivers = driversForPath(path);

  if (stages.length === 0 && drivers.length === 0) return null;

  return (
    <section className="roadmap-fit" aria-label="Where this service fits on the AI strategy roadmap">
      <div className="container">
        <div className="roadmap-fit-card">
          <div className="roadmap-fit-group">
            <span className="roadmap-fit-label">Readiness stages</span>
            <ul role="list" className="roadmap-tag-list">
              {stages.map((stage) => (
                <li key={stage.id} className="roadmap-tag">
                  {stage.name}
                </li>
              ))}
            </ul>
          </div>
          <div className="roadmap-fit-group">
            <span className="roadmap-fit-label">Value drivers</span>
            <ul role="list" className="roadmap-tag-list">
              {drivers.map((driver) => (
                <li key={driver.id} className="roadmap-tag roadmap-tag--driver">
                  {driver.name}
                </li>
              ))}
            </ul>
          </div>
          <Link className="roadmap-fit-link" to="/ai-strategy-roadmap">
            See the AI strategy roadmap
          </Link>
        </div>
      </div>
    </section>
  );
};

type FitListProps = {
  forYou: string[];
  notForYou: string[];
};

export const FitList = ({ forYou, notForYou }: FitListProps) => (
  <div className="pillar-two-col">
    <article className="pillar-card">
      <h3>This is a fit if</h3>
      <ul role="list" className="pillar-list">
        {forYou.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </article>
    <article className="pillar-card">
      <h3>Probably not a fit if</h3>
      <ul role="list" className="pillar-list">
        {notForYou.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </article>
  </div>
);

type OfferCalloutProps = {
  offerId: OfferId;
  nonprofit?: boolean;
};

export const OfferCallout = ({ offerId, nonprofit = false }: OfferCalloutProps) => {
  const offer = getOffer(offerId);
  return (
    <aside className="pillar-card" aria-label={`Starting offer: ${offer.name}`}>
      <h3>{offer.name}</h3>
      <p>
        <strong>{offer.startingPrice}</strong> · {offer.duration}
      </p>
      {nonprofit ? <p>{STEWARDSHIP_RATE}</p> : null}
      <Link className="roadmap-fit-link" to={`/pricing#${offer.id}`}>
        See pricing and terms
      </Link>
    </aside>
  );
};
