import {
  MINISTRIES_HEADING,
  MINISTRIES_INTRO,
  MINISTRIES_KICKER,
  MINISTRIES_SCOPE_LABEL,
  ministries,
  type Ministry,
} from '../content/ministries';
import './MinistriesServed.css';

type MinistriesServedProps = {
  variant?: 'full' | 'compact';
  headingLevel?: 2 | 3;
};

const MinistryLink = ({ ministry }: { ministry: Ministry }) => (
  <a href={ministry.url} target="_blank" rel="noopener noreferrer">
    {ministry.name}
    <span className="visually-hidden"> (opens in a new tab)</span>
  </a>
);

const MinistriesServed = ({ variant = 'full', headingLevel = 2 }: MinistriesServedProps) => {
  const Heading = `h${headingLevel}` as 'h2' | 'h3';

  if (variant === 'compact') {
    return (
      <div className="ministries-served ministries-served--compact">
        <Heading className="ministries-served-title">{MINISTRIES_HEADING}</Heading>
        <ul role="list" className="ministries-served-list">
          {ministries.map((m) => (
            <li key={m.id}>
              <MinistryLink ministry={m} /> — {m.scope}
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <section id="ministries-served" className="ministries-served" aria-labelledby="ministries-served-heading">
      <div className="container">
        <span className="section-kicker">{MINISTRIES_KICKER}</span>
        <Heading id="ministries-served-heading" className="section-title section-title--left ministries-served-title">
          {MINISTRIES_HEADING}
        </Heading>
        <p className="ministries-served-intro">{MINISTRIES_INTRO}</p>
        <ul role="list" className="ministries-served-list">
          {ministries.map((m) => (
            <li key={m.id} className="ministries-served-item">
              <MinistryLink ministry={m} />
              <p>{`${MINISTRIES_SCOPE_LABEL} ${m.scope}`}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};

export default MinistriesServed;
