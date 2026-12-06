import { Link } from 'react-router-dom';
import { CAPACITY_LINE } from '../content/offers';
import './Home.css';

const Hero = () => {
  return (
    <section id="home" className="hero">
      <div className="container">
        <div className="hero-shell hero-shell--single">
          <div className="hero-content">
            <div className="hero-logo-panel">
              <img
                src="/images/logos/site-logo-large.png"
                alt="King David Consulting LLC" className="hero-logo"
                width={823}
                height={543}
                fetchPriority="high"
              />
            </div>
            <span className="hero-eyebrow">Forward-deployed engineering for Microsoft, Azure and .NET teams</span>
            <h1 className="hero-title">Senior Azure, .NET and AI engineering, embedded with your team and shipping to production.</h1>
            <p className="hero-subtitle">
              We work inside your repos, standups and Azure tenant. We build and deploy, then hand everything over, and you own it.
            </p>
            <p className="hero-capacity">{CAPACITY_LINE}</p>
            <div className="hero-actions">
              <Link to="/contact" className="cta-button">
                Tell us about your project
              </Link>
              <Link to="/pricing" className="secondary-button">See pricing</Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Hero;
