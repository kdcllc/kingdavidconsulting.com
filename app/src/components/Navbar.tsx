import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

interface NavbarProps {
  scrolled: boolean;
}

const menuItems = [
  { label: 'Home', href: '/' },
  { label: 'Services', href: '/services' },
  { label: 'Proof Library', href: '/case-studies' },
  { label: 'Projects', href: '/projects' },
  { label: 'Clients', href: '/clients' },
  { label: 'About', href: '/about' },
  { label: 'Contact', href: '/contact' },
];

const Navbar = ({ scrolled }: NavbarProps) => {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : '';

    return () => {
      document.body.style.overflow = '';
    };
  }, [menuOpen]);

  const closeMenu = () => setMenuOpen(false);

  return (
    <nav className={`navbar ${scrolled ? 'scrolled' : ''}`}>
      <div className="container navbar-shell">
        <div className="nav-brand">
          <Link to="/" className="nav-brand-link" aria-label="King David Consulting LLC home" onClick={closeMenu}>
            <div className="nav-logo-wrap">
              <img src="/images/logos/site-logo-small.png" alt="King David Consulting LLC" className="nav-logo" />
            </div>
            <div>
              <span className="nav-brand-title">King David Consulting LLC</span>
              <span className="nav-brand-subtitle">Agentic AI • Azure modernization</span>
            </div>
          </Link>
        </div>

        <div className="nav-desktop">
          <ul className="nav-menu">
            {menuItems.map((item) => (
              <li key={item.href}>
                <Link to={item.href}>{item.label}</Link>
              </li>
            ))}
            <li>
              <a href="https://tech.kingdavidconsulting.com/" target="_blank" rel="noopener noreferrer">
                Blog
              </a>
            </li>
          </ul>
          <Link to="/contact" className="nav-cta">
            Start with the intake form
          </Link>
        </div>

        <button
          type="button"
          className="mobile-menu-button"
          aria-expanded={menuOpen}
          aria-controls="mobile-menu"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span />
          <span />
          <span />
        </button>
      </div>

      <div className={`mobile-menu-panel ${menuOpen ? 'open' : ''}`} id="mobile-menu">
        <div className="container mobile-menu-inner">
          <ul className="mobile-menu-links">
            {menuItems.map((item) => (
              <li key={item.href}>
                <Link to={item.href} onClick={closeMenu}>
                  {item.label}
                </Link>
              </li>
            ))}
            <li>
              <a href="https://tech.kingdavidconsulting.com/" target="_blank" rel="noopener noreferrer" onClick={closeMenu}>
                Blog
              </a>
            </li>
          </ul>
          <Link to="/contact" className="nav-cta nav-cta--mobile" onClick={closeMenu}>
            Start with the intake form
          </Link>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
