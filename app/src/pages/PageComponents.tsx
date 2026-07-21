import { Link } from 'react-router-dom';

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

const renderAction = (label: string, href: string, variant: 'primary' | 'secondary' = 'primary') => {
  const className = variant === 'secondary' ? 'secondary-button' : 'cta-button';

  if (href.startsWith('mailto:') || href.startsWith('http://') || href.startsWith('https://')) {
    const target = href.startsWith('mailto:') ? undefined : '_blank';
    const rel = target ? 'noopener noreferrer' : undefined;

    return (
      <a key={label} className={className} href={href} target={target} rel={rel}>
        {label}
      </a>
    );
  }

  return (
    <Link key={label} className={className} to={href}>
      {label}
    </Link>
  );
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
          {renderAction(primaryAction.label, primaryAction.href)}
          {secondaryAction ? renderAction(secondaryAction.label, secondaryAction.href, 'secondary') : null}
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
      <ul className="pillar-list">
        {leftItems.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </article>
    <article className="pillar-card">
      <h3>{rightTitle}</h3>
      <ul className="pillar-list">
        {rightItems.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </article>
  </div>
);

type FAQProps = {
  items: { question: string; answer: string }[];
};

export const FAQList = ({ items }: FAQProps) => (
  <div className="pillar-faq-grid">
    {items.map((faq) => (
      <details key={faq.question} className="pillar-faq-item">
        <summary>{faq.question}</summary>
        <p>{faq.answer}</p>
      </details>
    ))}
  </div>
);