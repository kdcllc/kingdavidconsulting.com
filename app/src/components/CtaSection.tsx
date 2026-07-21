import { Link } from 'react-router-dom';

type Action = {
  label: string;
  href: string;
  external?: boolean;
  variant?: 'primary' | 'secondary';
};

interface CtaSectionProps {
  title: string;
  description: string;
  primaryAction: Action;
  secondaryAction?: Action;
  variant?: 'light' | 'dark';
}

const renderAction = (action: Action) => {
  const className = action.variant === 'secondary' ? 'secondary-button' : 'cta-button';
  const isMailto = action.href.startsWith('mailto:');
  const isExternal = action.external || /^https?:\/\//.test(action.href);

  if (isMailto || isExternal) {
    return (
      <a
        key={action.label}
        href={action.href}
        className={className}
        target={isMailto ? undefined : '_blank'}
        rel={isMailto ? undefined : 'noopener noreferrer'}
      >
        {action.label}
      </a>
    );
  }

  return (
    <Link key={action.label} to={action.href} className={className}>
      {action.label}
    </Link>
  );
};

const CtaSection = ({
  title,
  description,
  primaryAction,
  secondaryAction,
  variant = 'dark',
}: CtaSectionProps) => {
  return (
    <section className={`cta-band cta-band--${variant}`}>
      <div className="container">
        <div className="cta-band-shell">
          <div>
            <span className="section-kicker">Next step</span>
            <h2 className="cta-band-title">{title}</h2>
            <p className="cta-band-description">{description}</p>
          </div>
          <div className="cta-band-actions">
            {renderAction(primaryAction)}
            {secondaryAction && renderAction(secondaryAction)}
          </div>
        </div>
      </div>
    </section>
  );
};

export default CtaSection;
