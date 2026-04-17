import { Link } from 'react-router-dom';

type Action = {
  label: string;
  href: string;
  external?: boolean;
  variant?: 'primary' | 'secondary';
};

interface PageHeroProps {
  eyebrow: string;
  title: string;
  description: string;
  primaryAction?: Action;
  secondaryAction?: Action;
}

const renderAction = (action: Action) => {
  const className = action.variant === 'secondary' ? 'secondary-button' : 'cta-button';

  if (action.external) {
    return (
      <a key={action.label} href={action.href} className={className} target="_blank" rel="noopener noreferrer">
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

const PageHero = ({ eyebrow, title, description, primaryAction, secondaryAction }: PageHeroProps) => {
  return (
    <section className="page-hero">
      <div className="container">
        <div className="page-hero-content">
          <span className="hero-eyebrow">{eyebrow}</span>
          <h1 className="page-hero-title">{title}</h1>
          <p className="page-hero-description">{description}</p>
          {(primaryAction || secondaryAction) && (
            <div className="hero-actions">
              {primaryAction && renderAction(primaryAction)}
              {secondaryAction && renderAction(secondaryAction)}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default PageHero;
