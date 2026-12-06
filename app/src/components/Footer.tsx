import { Link } from 'react-router-dom';

const Footer = () => {
  return (
    <footer className="footer">
      <div className="container footer-layout">
        <div className="footer-brand">
          <div className="footer-logo-wrap">
            <img src="/images/logos/site-logo-small.png" alt="King David Consulting LLC" className="footer-logo" width="70" height="46" />
          </div>
          <div>
            <h2>King David Consulting LLC</h2>
            <p>AI strategy, data readiness, and practical modernization work for teams that need a clearer next step.</p>
          </div>
        </div>
        <nav className="footer-links" aria-label="Footer">
          <ul>
            <li><Link to="/ai-strategy-roadmap">AI Strategy Roadmap</Link></li>
            <li><Link to="/case-studies">Approach patterns</Link></li>
            <li><Link to="/projects">How we deliver</Link></li>
            <li><Link to="/clients">Clients</Link></li>
            <li><Link to="/contact">Contact</Link></li>
            <li><a href="/llms.txt">llms.txt</a></li>
            <li><a href="/sitemap.xml">Sitemap</a></li>
          </ul>
        </nav>
      </div>
      <div className="container footer-bottom">
        <p>&copy; 2026 King David Consulting LLC. All rights reserved.</p>
      </div>
    </footer>
  );
};

export default Footer;
