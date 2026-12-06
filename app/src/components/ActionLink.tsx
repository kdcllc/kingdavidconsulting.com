import { Link } from 'react-router-dom';

interface ActionLinkProps {
  href: string;
  label: string;
  variant?: 'primary' | 'secondary';
  /** Force new-tab behaviour, e.g. for a relative link to a file. */
  external?: boolean;
  className?: string;
}

const ActionLink = ({ href, label, variant = 'primary', external = false, className }: ActionLinkProps) => {
  const classes = [variant === 'secondary' ? 'secondary-button' : 'cta-button', className].filter(Boolean).join(' ');

  if (href.startsWith('mailto:') || href.startsWith('tel:')) {
    return (
      <a href={href} className={classes}>
        {label}
      </a>
    );
  }

  if (external || /^https?:\/\//.test(href)) {
    return (
      <a href={href} className={classes} target="_blank" rel="noopener noreferrer">
        {label}
        <span className="visually-hidden"> (opens in a new tab)</span>
      </a>
    );
  }

  return (
    <Link to={href} className={classes}>
      {label}
    </Link>
  );
};

export default ActionLink;
