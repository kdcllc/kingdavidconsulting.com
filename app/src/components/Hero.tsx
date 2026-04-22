import { Link } from 'react-router-dom';

const readinessSteps = [
  {
    step: 'Step 1',
    title: 'Assess AI maturity',
    description:
      'Clarify workflows, data access, governance, and Azure constraints before anyone overcommits to tooling.',
  },
  {
    step: 'Step 2',
    title: 'Identify and prioritize use cases',
    description:
      'Focus on the use cases that fit the current stack, team readiness, and business pressure instead of chasing every AI idea at once.',
  },
  {
    step: 'Step 3',
    title: 'Test in sandbox or pilot',
    description:
      'Move into a controlled proof with Microsoft-aligned delivery patterns, repo-backed implementation detail, and a clear next decision.',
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
            <span className="hero-eyebrow">3-Step AI Readiness Framework</span>
            <h1 className="hero-title">From AI curious to confident in 3 steps.</h1>
            <p className="hero-subtitle">
              King David Consulting LLC helps teams assess AI maturity, prioritize the right use cases, and test safely in
              a sandbox or pilot using Azure and Microsoft-aligned delivery patterns.
            </p>
            <div className="hero-actions">
              <Link to="/contact" className="cta-button">
                Start the readiness conversation
              </Link>
              <Link to="/services" className="secondary-button">
                See the 3-step framework
              </Link>
            </div>
            <p className="hero-supporting-note">
              Proof stays grounded in public repos, Azure architecture patterns, and the current Microsoft stack — not
              invented client outcomes.
            </p>
            <div className="hero-chip-row" aria-label="Focus areas">
              <span className="hero-chip">AI maturity diagnostics</span>
              <span className="hero-chip">Use-case prioritization</span>
              <span className="hero-chip">Sandbox pilots</span>
              <span className="hero-chip">Repo-backed proof</span>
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
