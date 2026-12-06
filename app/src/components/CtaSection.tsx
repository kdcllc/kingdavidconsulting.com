import ActionLink from './ActionLink';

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
            <ActionLink {...primaryAction} />
            {secondaryAction && <ActionLink {...secondaryAction} />}
          </div>
        </div>
      </div>
    </section>
  );
};

export default CtaSection;
