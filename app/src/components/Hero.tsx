import { Link } from 'react-router-dom';
import { readinessStages, valueDrivers } from '../content/roadmap';

const driverHighlights = valueDrivers.slice(0, 3);

const Hero = () => {
  return (
    <section id="home" className="hero">
      <div className="container">
        <div className="hero-shell">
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
            <span className="hero-eyebrow">AI strategy & delivery</span>
            <h1 className="hero-title">Know your AI readiness stage, then take the next step on Azure.</h1>
            <p className="hero-subtitle">
              We help you place your organization on a five-stage path from Exploring to Realizing, close the gap in the area that matters most, and deliver one measurable use case at a time.
            </p>
            <p className="hero-supporting-note">Built for Microsoft-, Azure-, and .NET-oriented teams that need a practical path from AI interest to delivery.</p>
            <div className="hero-actions">
              <Link to="/contact" className="cta-button">
                Start a strategy conversation
              </Link>
              <Link to="/ai-strategy-roadmap" className="secondary-button">Explore the AI strategy roadmap</Link>
            </div>
            <ul className="hero-chip-row" aria-label="Readiness stages">
              {readinessStages.map((stage) => (
                <li key={stage.id} className="hero-chip">{stage.name}</li>
              ))}
            </ul>
          </div>

          <div className="hero-proof-grid">
            {driverHighlights.map((driver, index) => (
              <article key={driver.id} className="hero-proof-card">
                <span className="hero-proof-card-step">{`Driver ${index + 1}`}</span>
                <h2>{driver.name}</h2>
                <p>{driver.summary}</p>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default Hero;
