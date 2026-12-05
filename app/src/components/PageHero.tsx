import type { CSSProperties } from 'react';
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
  /** Decorative background illustration (public path), weighted to the right of the hero. */
  image?: string;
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

const PageHero = ({ eyebrow, title, description, primaryAction, secondaryAction, image }: PageHeroProps) => {
  return (
    <section
      className={image ? 'page-hero page-hero--image' : 'page-hero'}
      style={image ? ({ '--page-hero-image': `url('${image}')` } as CSSProperties) : undefined}
    >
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
