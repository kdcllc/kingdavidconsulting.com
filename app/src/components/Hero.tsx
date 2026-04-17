import { Link } from 'react-router-dom';

const proofPoints = [
  {
    title: 'Agentic AI delivery',
    description: 'Design copilots, tool-using agents, and knowledge workflows that solve a real operating problem.',
  },
  {
    title: 'Azure migration and modernization',
    description: 'Turn Azure moves into a clearer modernization plan instead of a risky lift-and-shift guess.',
  },
  {
    title: 'Microsoft-aligned implementation',
    description: 'Work inside the Microsoft ecosystem with Azure services, Fabric patterns, Forms, Clarity, and .NET accelerators already visible across this site and repo.',
  },
];

const Hero = () => {
  return (
    <section id="home" className="hero">
      <div className="container">
        <div className="hero-shell">
          <div className="hero-content">
            <div className="hero-logo-panel">
              <img src="/images/logos/site-logo-large.png" alt="King David Consulting LLC" className="hero-logo" />
            </div>
            <span className="hero-eyebrow">Agentic AI + Azure migration services</span>
            <h1 className="hero-title">Move from AI interest and Azure pressure to a concrete delivery plan.</h1>
            <p className="hero-subtitle">
              King David Consulting LLC helps teams modernize on Azure, design agentic AI systems, and ship practical software without making buyers work to understand the offer.
            </p>
            <div className="hero-actions">
              <Link to="/contact" className="cta-button">
                Start the conversation
              </Link>
              <Link to="/services" className="secondary-button">
                Explore services
              </Link>
            </div>
            <p className="hero-supporting-note">
              Built around Azure, Microsoft tooling, and public open-source proof—not vague innovation language.
            </p>
            <div className="hero-chip-row" aria-label="Focus areas">
              <span className="hero-chip">Azure modernization</span>
              <span className="hero-chip">Agentic AI</span>
              <span className="hero-chip">Microsoft Fabric</span>
              <span className="hero-chip">Open-source accelerators</span>
            </div>
          </div>

          <div className="hero-proof-grid">
            {proofPoints.map((point) => (
              <article key={point.title} className="hero-proof-card">
                <h2>{point.title}</h2>
                <p>{point.description}</p>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default Hero;
