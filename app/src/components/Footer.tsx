import { Link } from 'react-router-dom';
import { POSTAL_ADDRESS } from '../content/company';
import { POSITIONING_LINE } from '../content/stack';

const Footer = () => {
  return (
    <footer className="footer">
      <div className="container footer-layout">
        <div className="footer-brand">
          <div className="footer-logo-wrap">
            <img
              src="/images/logos/site-logo-small.png"
              alt="King David Consulting LLC"
              className="footer-logo"
              width="70"
              height="46"
              loading="lazy"
              fetchPriority="low"
              decoding="async"
            />
          </div>
          <div>
            <h2>King David Consulting LLC</h2>
            <p>{POSITIONING_LINE}</p>
          </div>
        </div>
        <nav className="footer-links" aria-label="Footer">
          <ul role="list">
            <li>
              <Link to="/services">Services</Link>
            </li>
            <li>
              <Link to="/forward-deployed-engineer">What is an FDE?</Link>
            </li>
            <li>
              <Link to="/fde-vs-staff-augmentation">FDE vs staff augmentation</Link>
            </li>
            <li>
              <Link to="/sample-deliverables">Sample deliverables</Link>
            </li>
            <li>
              <Link to="/for-microsoft-partners">For Microsoft partners</Link>
            </li>
            <li>
              <Link to="/agent-kit">Agent Kit</Link>
            </li>
            <li>
              <Link to="/pricing">Pricing</Link>
            </li>
            <li>
              <Link to="/work">Work</Link>
            </li>
            <li>
              <Link to="/for-ministries">Ministries &amp; Nonprofits</Link>
            </li>
            <li>
              <Link to="/ai-strategy-roadmap">AI strategy roadmap</Link>
            </li>
            <li>
              <Link to="/about">About</Link>
            </li>
            <li>
              <Link to="/contact">Contact</Link>
            </li>
            <li>
              <Link to="/privacy">Privacy</Link>
            </li>
            <li>
              <a href="/llms.txt">llms.txt</a>
            </li>
            <li>
              <a href="/sitemap.xml">Sitemap</a>
            </li>
          </ul>
        </nav>
      </div>
      <div className="container footer-bottom">
        <p>&copy; 2026 King David Consulting LLC. All rights reserved. &middot; {POSTAL_ADDRESS}</p>
      </div>
    </footer>
  );
};

export default Footer;
