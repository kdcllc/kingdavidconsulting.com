import { Link } from 'react-router-dom';

const readinessSteps = [
  {
    step: 'Theme 1',
    title: 'Business strategy first',
    description: 'AI works best when it is tied to a measurable business outcome instead of a pile of disconnected experiments.',
  },
  {
    step: 'Theme 2',
    title: 'Data readiness is the critical path',
    description: 'The fastest route to value starts with clean access, governed context, and a realistic view of the data you can trust.',
  },
  {
    step: 'Theme 3',
    title: 'Scale with trust and skilling',
    description: 'Adoption lasts when humans stay in the loop, governance is explicit, and teams learn the new operating model together.',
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
            <span className="hero-eyebrow">AI strategy & delivery</span>
            <h1 className="hero-title">Move from AI interest to enterprise-ready transformation.</h1>
            <p className="hero-subtitle">
              King David Consulting LLC helps organizations turn AI interest into practical progress: one measurable use case,
              data readiness, responsible rollout, and an adoption plan that can actually scale.
            </p>
            <div className="hero-actions">
              <Link to="/contact" className="cta-button">
                Start the strategy conversation
              </Link>
              <Link to="/services" className="secondary-button">
                See the offer
              </Link>
            </div>
            <div className="hero-chip-row" aria-label="Focus areas">
              <span className="hero-chip">Business strategy</span>
              <span className="hero-chip">Data readiness</span>
              <span className="hero-chip">Responsible adoption</span>
              <span className="hero-chip">Role-based skilling</span>
            </div>
          </div>

          <div className="hero-proof-grid">
            {readinessSteps.map((step) => (
              <article key={step.title} className="hero-proof-card">
                <span className="hero-proof-card-step">{step.step}</span>
                <h2>{step.title}</h2>
                <p>{step.description}</p>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default Hero;
