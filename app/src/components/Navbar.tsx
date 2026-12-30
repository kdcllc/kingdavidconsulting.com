import { useEffect, useRef, useState, type FocusEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { flushSync } from 'react-dom';
import { Link, useLocation } from 'react-router-dom';

interface NavbarProps {
  scrolled: boolean;
}

const coreMenuItems = [
  { label: 'What is an FDE?', href: '/forward-deployed-engineer' },
  { label: 'Ministries', href: '/for-ministries' },
  { label: 'Agent Kit', href: '/agent-kit' },
  { label: 'Pricing', href: '/pricing' },
  { label: 'Work', href: '/work' },
  { label: 'About', href: '/about' },
];

const solutionMenuItems = [
  { label: 'All services', href: '/services' },
  { label: 'Azure Migration & Modernization', href: '/azure-migration-modernization' },
  { label: 'Copilot Consulting', href: '/microsoft-copilot-consulting' },
  { label: 'AI Agent Development', href: '/ai-agent-development-azure' },
  { label: '.NET Modernization', href: '/dotnet-modernization' },
  { label: 'Ministries & Nonprofits', href: '/for-ministries' },
  { label: 'Azure Cost Optimization', href: '/azure-cost-optimization' },
];

const Navbar = ({ scrolled }: NavbarProps) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [solutionsOpen, setSolutionsOpen] = useState(false);
  const location = useLocation();
  const solutionsRef = useRef<HTMLLIElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const menuOpenRef = useRef(false);
  const [lastPath, setLastPath] = useState(location.pathname);

  if (lastPath !== location.pathname) {
    setLastPath(location.pathname);
    setMenuOpen(false);
    setSolutionsOpen(false);
  }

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
        if (panelRef.current?.contains(document.activeElement)) {
          triggerRef.current?.focus();
        }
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

  const panelLinks = () => Array.from(panelRef.current?.querySelectorAll<HTMLAnchorElement>('a') ?? []);

  const handleTriggerKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      const first = panelLinks()[0];
      // The panel is display:none until .open, so reveal it before focusing.
      flushSync(() => setSolutionsOpen(true));
      first?.focus();
    }
  };

  const handlePanelKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const links = panelLinks();
    const index = links.indexOf(document.activeElement as HTMLAnchorElement);
    if (index === -1) return;
    const next = event.key === 'ArrowDown' ? (index + 1) % links.length : (index - 1 + links.length) % links.length;
    links[next]?.focus();
  };

  const handleDropdownBlur = (event: FocusEvent<HTMLLIElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setSolutionsOpen(false);
    }
  };

  const handleNavBlur = (event: FocusEvent<HTMLElement>) => {
    if (menuOpenRef.current && !event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setMenuOpen(false);
    }
  };

  return (
    <nav aria-label="Main" className={`navbar ${scrolled ? 'scrolled' : ''}`} onBlur={handleNavBlur}>
      <div className="container navbar-shell">
        <div className="nav-brand">
          <Link to="/" className="nav-brand-link" onClick={closeMenu}>
            <div className="nav-logo-wrap">
              <img src="/images/logos/site-logo-small.png" alt="" className="nav-logo" width="70" height="46" fetchPriority="low" />
            </div>
            <div>
              <span className="nav-brand-title">King David Consulting LLC</span>
              <span className="nav-brand-subtitle">Forward-deployed engineers on your projects</span>
            </div>
          </Link>
        </div>

        <div className="nav-desktop">
          <ul role="list" className="nav-menu">
            <li className={`nav-menu-dropdown ${isSolutionPath ? 'current' : ''}`} ref={solutionsRef} onBlur={handleDropdownBlur}>
              <button
                type="button"
                ref={triggerRef}
                onKeyDown={handleTriggerKeyDown}
                className="nav-menu-dropdown-trigger"
                aria-expanded={solutionsOpen}
                aria-controls="solutions-menu"
                aria-current={isSolutionPath ? 'true' : undefined}
                onClick={() => setSolutionsOpen((open) => !open)}
              >
                Services
              </button>
              <div
                className={`nav-menu-dropdown-panel ${solutionsOpen ? 'open' : ''}`}
                id="solutions-menu"
                ref={panelRef}
                onKeyDown={handlePanelKeyDown}
              >
                {solutionMenuItems.map((item) => (
                  <Link
                    key={item.href}
                    to={item.href}
                    onClick={closeMenu}
                    className={isCurrentPath(item.href) ? 'current' : undefined}
                    aria-current={isCurrentPath(item.href) ? 'page' : undefined}
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            </li>
            {coreMenuItems.map((item) => (
              <li key={item.href}>
                <Link
                  to={item.href}
                  className={isCurrentPath(item.href) ? 'current' : undefined}
                  aria-current={isCurrentPath(item.href) ? 'page' : undefined}
                >
                  {item.label}
                </Link>
              </li>
            ))}
            <li>
              <a href="https://tech.kingdavidconsulting.com/" target="_blank" rel="noopener noreferrer">
                Blog<span className="visually-hidden"> (opens in a new tab)</span>
              </a>
            </li>
          </ul>
          <Link to="/contact" className="nav-cta">
            Contact us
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
          <ul role="list" className="mobile-menu-links">
            <li className="mobile-menu-section">
              <button
                type="button"
                className="mobile-menu-section-trigger"
                aria-expanded={solutionsOpen}
                aria-controls="mobile-solutions-menu"
                aria-current={isSolutionPath ? 'true' : undefined}
                onClick={() => setSolutionsOpen((open) => !open)}
              >
                Services
              </button>
              <div className={`mobile-menu-submenu ${solutionsOpen ? 'open' : ''}`} id="mobile-solutions-menu" inert={!solutionsOpen}>
                {solutionMenuItems.map((item) => (
                  <Link
                    key={item.href}
                    to={item.href}
                    onClick={closeMenu}
                    className={isCurrentPath(item.href) ? 'current' : undefined}
                    aria-current={isCurrentPath(item.href) ? 'page' : undefined}
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            </li>
            {coreMenuItems.map((item) => (
              <li key={item.href}>
                <Link
                  to={item.href}
                  onClick={closeMenu}
                  className={isCurrentPath(item.href) ? 'current' : undefined}
                  aria-current={isCurrentPath(item.href) ? 'page' : undefined}
                >
                  {item.label}
                </Link>
              </li>
            ))}
            <li>
              <a href="https://tech.kingdavidconsulting.com/" target="_blank" rel="noopener noreferrer" onClick={closeMenu}>
                Blog<span className="visually-hidden"> (opens in a new tab)</span>
              </a>
            </li>
          </ul>
          <Link to="/contact" className="nav-cta nav-cta--mobile" onClick={closeMenu}>
            Contact us
          </Link>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
