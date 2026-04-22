interface ServiceCard {
  step: string;
  icon: string;
  title: string;
  description: string;
  points: string[];
  proof: string;
}

const services: ServiceCard[] = [
  {
    step: 'Step 1',
    icon: '🧭',
    title: 'Assess AI maturity',
    description:
      'Start with a practical diagnostic of workflows, systems, governance, data access, and Azure readiness so the buying decision is based on operating reality.',
    points: ['Current-state review', 'Readiness gaps and blockers', 'Delivery constraints worth solving first'],
    proof: 'Best when the team knows AI matters but needs a sharper read on what is truly ready.',
  },
  {
    step: 'Step 2',
    icon: '🎯',
    title: 'Identify and prioritize use cases',
    description:
      'Turn broad interest into a tighter shortlist by comparing use-case fit, implementation effort, Microsoft stack alignment, and what can be proven safely.',
    points: ['Use-case library and shortlist', 'Prioritization based on stack and risk', 'A clearer recommendation for the next build'],
    proof: 'Best when there are too many AI ideas and not enough confidence about which one deserves a pilot.',
  },
  {
    step: 'Step 3',
    icon: '🧪',
    title: 'Test in sandbox or pilot',
    description:
      'Build controlled working proof with Azure-hosted agents, governed data access, secure configuration, and isolated execution patterns already visible in public repos.',
    points: ['Sandbox or pilot scope', 'Repo-backed implementation patterns', 'Decision-ready proof instead of slideware'],
    proof: 'Best when the next move should produce a real signal without pretending the pilot is already a full program.',
  },
];

const Services = () => {
  return (
    <section id="services" className="services">
      <div className="container">
        <div className="section-header section-header--center">
          <span className="section-kicker">Services aligned to the journey</span>
          <h2 className="section-title">The offer follows one readiness path, not disconnected service cards</h2>
          <p className="section-description">
            Each engagement is framed around the decision in front of the buyer: understand readiness, choose the right
            use case, then test with working proof.
          </p>
        </div>
        <div className="services-grid">
          {services.map((service) => (
            <article key={service.title} className="service-card">
              <div className="service-card-header">
                <span className="service-stage">{service.step}</span>
                <div className="service-icon">{service.icon}</div>
              </div>
              <h3>{service.title}</h3>
              <p>{service.description}</p>
              <ul className="service-points">
                {service.points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
              <p className="service-proof-note">{service.proof}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Services;
