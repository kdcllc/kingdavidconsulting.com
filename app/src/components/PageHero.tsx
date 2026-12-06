import type { CSSProperties } from 'react';
import ActionLink from './ActionLink';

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
              {primaryAction && <ActionLink {...primaryAction} />}
              {secondaryAction && <ActionLink {...secondaryAction} />}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default PageHero;
