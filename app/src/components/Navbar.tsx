import { Link } from 'react-router-dom';

interface NavbarProps {
  scrolled: boolean;
}

const Navbar = ({ scrolled }: NavbarProps) => {
  return (
    <nav className={`navbar ${scrolled ? 'scrolled' : ''}`}>
      <div className="container">
        <div className="nav-brand" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: '12px', textDecoration: 'none', color: 'inherit' }}>
            <div style={{ 
              background: 'white', 
              borderRadius: '50%', 
              padding: '8px', 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center',
              boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
            }}>
              <img src="/images/logos/site-logo-small.png" alt="King David Consulting LLC" style={{ height: '40px', width: 'auto', display: 'block' }} />
            </div>
            <h1>King David Consulting LLC</h1>
          </Link>
        </div>
        <ul className="nav-menu">
          <li><Link to="/">Home</Link></li>
          <li><Link to="/services">Services</Link></li>
          <li><Link to="/case-studies">Case Studies</Link></li>
          <li><Link to="/projects">Projects</Link></li>
          <li><Link to="/clients">Clients</Link></li>
          <li><Link to="/about">About</Link></li>
          <li><a href="https://tech.kingdavidconsulting.com/" target="_blank" rel="noopener noreferrer">Blog</a></li>
          <li><a href="https://buymeacoffee.com/vyve0og" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent-color)' }}>Support ☕</a></li>
          <li><Link to="/contact">Contact</Link></li>
        </ul>
      </div>
    </nav>
  );
};

export default Navbar;
