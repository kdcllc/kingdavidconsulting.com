import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';

interface NavbarProps {
  scrolled: boolean;
}

const coreMenuItems = [
  { label: 'Home', href: '/' },
  { label: 'Services', href: '/services' },
  { label: 'AI Roadmap', href: '/ai-strategy-roadmap' },
  { label: 'About', href: '/about' },
  { label: 'Contact', href: '/contact' },
];

const solutionMenuItems = [
  { label: 'Azure Migration & Modernization', href: '/azure-migration-modernization' },
  { label: 'Copilot Consulting', href: '/microsoft-copilot-consulting' },
  { label: 'AI Agent Development', href: '/ai-agent-development-azure' },
  { label: '.NET Modernization', href: '/dotnet-modernization' },
  { label: 'Technology for Ministries', href: '/for-ministries' },
  { label: 'Azure Cost Optimization', href: '/azure-cost-optimization' },
];

const Navbar = ({ scrolled }: NavbarProps) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [solutionsOpen, setSolutionsOpen] = useState(false);
  const location = useLocation();
  const solutionsRef = useRef<HTMLLIElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const menuOpenRef = useRef(false);

  const isCurrentPath = (href: string) => location.pathname === href;
  const isSolutionPath = solutionMenuItems.some((item) => isCurrentPath(item.href));

  useEffect(() => {
    menuOpenRef.current = menuOpen;
  }, [menuOpen]);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : '';

    return () => {
      document.body.style.overflow = '';
    };
  }, [menuOpen]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSolutionsOpen(false);
        if (menuOpenRef.current) {
          setMenuOpen(false);
          menuButtonRef.current?.focus();
        }
      }
    };

    const handlePointerDown = (event: PointerEvent) => {
      if (solutionsRef.current && !solutionsRef.current.contains(event.target as Node)) {
        setSolutionsOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('pointerdown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, []);

  const closeMenu = () => {
    setMenuOpen(false);
    setSolutionsOpen(false);
  };

  return (
    <nav aria-label="Main" className={`navbar ${scrolled ? 'scrolled' : ''}`}>
      <div className="container navbar-shell">
        <div className="nav-brand">
          <Link to="/" className="nav-brand-link" aria-label="King David Consulting LLC home" onClick={closeMenu}>
            <div className="nav-logo-wrap">
              <img src="/images/logos/site-logo-small.png" alt="King David Consulting LLC" className="nav-logo" />
            </div>
            <div>
              <span className="nav-brand-title">King David Consulting LLC</span>
              <span className="nav-brand-subtitle">AI strategy • Azure modernization</span>
            </div>
          </Link>
        </div>

        <div className="nav-desktop">
          <ul className="nav-menu">
            {coreMenuItems.map((item) => (
              <li key={item.href}>
                <Link to={item.href} className={isCurrentPath(item.href) ? 'current' : undefined} aria-current={isCurrentPath(item.href) ? 'page' : undefined}>{item.label}</Link>
              </li>
            ))}
            <li className={`nav-menu-dropdown ${isSolutionPath ? 'current' : ''}`} ref={solutionsRef}>
              <button
                type="button"
                className="nav-menu-dropdown-trigger"
                aria-expanded={solutionsOpen}
                aria-controls="solutions-menu"
                aria-current={isSolutionPath ? 'page' : undefined}
                onClick={() => setSolutionsOpen((open) => !open)}
              >
                Solutions
              </button>
              <div className={`nav-menu-dropdown-panel ${solutionsOpen ? 'open' : ''}`} id="solutions-menu">
                {solutionMenuItems.map((item) => (
                  <Link key={item.href} to={item.href} onClick={closeMenu} className={isCurrentPath(item.href) ? 'current' : undefined} aria-current={isCurrentPath(item.href) ? 'page' : undefined}>
                    {item.label}
                  </Link>
                ))}
              </div>
            </li>
            <li>
              <a href="https://tech.kingdavidconsulting.com/" target="_blank" rel="noopener noreferrer">
                Blog
              </a>
            </li>
          </ul>
          <Link to="/contact" className="nav-cta">
            Book a call
          </Link>
        </div>

        <button
          type="button"
          ref={menuButtonRef}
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

      <div className={`mobile-menu-panel ${menuOpen ? 'open' : ''}`} id="mobile-menu" inert={!menuOpen}>
        <div className="container mobile-menu-inner">
          <ul className="mobile-menu-links">
            {coreMenuItems.map((item) => (
              <li key={item.href}>
                <Link to={item.href} onClick={closeMenu} className={isCurrentPath(item.href) ? 'current' : undefined} aria-current={isCurrentPath(item.href) ? 'page' : undefined}>
                  {item.label}
                </Link>
              </li>
            ))}
            <li className="mobile-menu-section">
              <button
                type="button"
                className="mobile-menu-section-trigger"
                aria-expanded={solutionsOpen}
                aria-controls="mobile-solutions-menu"
                aria-current={isSolutionPath ? 'page' : undefined}
                onClick={() => setSolutionsOpen((open) => !open)}
              >
                Solutions
              </button>
              <div className={`mobile-menu-submenu ${solutionsOpen ? 'open' : ''}`} id="mobile-solutions-menu" inert={!solutionsOpen}>
                {solutionMenuItems.map((item) => (
                  <Link key={item.href} to={item.href} onClick={closeMenu} className={isCurrentPath(item.href) ? 'current' : undefined} aria-current={isCurrentPath(item.href) ? 'page' : undefined}>
                    {item.label}
                  </Link>
                ))}
              </div>
            </li>
            <li>
              <a href="https://tech.kingdavidconsulting.com/" target="_blank" rel="noopener noreferrer" onClick={closeMenu}>
                Blog
              </a>
            </li>
          </ul>
          <Link to="/contact" className="nav-cta nav-cta--mobile" onClick={closeMenu}>
            Book a call
          </Link>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
