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
    step: 'Theme 1',
    icon: '🧭',
    title: 'Business strategy',
    description:
      'Translate AI interest into a specific business objective, decision, and success measure so the roadmap starts with value.',
    points: ['One measurable use case', 'Clear business outcome', 'Success criteria the team can agree on'],
    proof: 'Best when the organization needs direction before it starts comparing tools or vendors.',
  },
  {
    step: 'Theme 2',
    icon: '🎯',
    title: 'Technology and data strategy',
    description:
      'Treat data readiness, integration boundaries, governance, and platform fit as the critical path for delivery.',
    points: ['Data access and quality', 'Governed context and integration', 'Platform fit across the stack'],
    proof: 'Best when the biggest risk is building on data that is not ready for trust or scale.',
  },
  {
    step: 'Theme 3',
    icon: '🧪',
    title: 'AI strategy, experience, and adoption',
    description:
      'Design the human workflow, the guardrails, and the adoption path so the experience helps people do real work.',
    points: ['Human-in-the-loop design', 'Responsible rollout', 'Role-based enablement and skilling'],
    proof: 'Best when success depends on people changing how they work, not just the model changing what it outputs.',
  },
];

const Services = () => {
  return (
    <section id="services" className="services">
      <div className="container">
        <div className="section-header section-header--center">
          <span className="section-kicker">Strategy themes</span>
          <h2 className="section-title">The offer follows a clear transformation path, not disconnected service cards</h2>
          <p className="section-description">
            Each engagement is framed around the decisions that matter most: what business outcome you want, what data
            must be ready, and how people will adopt the change.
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
