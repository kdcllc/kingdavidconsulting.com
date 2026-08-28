import { Link } from 'react-router-dom';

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

const solutions = [
  { title: 'Azure migration and modernization', description: 'Create a practical path for cloud migration, modernization, governance, cost control, and AI-ready architecture.', href: '/azure-migration-modernization' },
  { title: 'Microsoft Copilot consulting and rollout', description: 'Evaluate readiness, establish guardrails, and plan adoption around real work.', href: '/microsoft-copilot-consulting' },
  { title: 'AI agent development on Azure', description: 'Design governed agents around a focused business process and human review.', href: '/ai-agent-development-azure' },
  { title: '.NET modernization', description: 'Reduce legacy application risk with a clear modernization roadmap and Azure fit.', href: '/dotnet-modernization' },
  { title: 'Technology for ministries and nonprofits', description: 'Improve stewardship, systems, and practical automation for mission-led organizations.', href: '/for-ministries' },
  { title: 'Azure cost optimization', description: 'Find waste patterns and build cost-control practices that support performance.', href: '/azure-cost-optimization' },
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
        <div className="solutions-header">
          <h3>Explore the work by the decision you need to make</h3>
          <p>Each service starts with the next practical decision, then connects strategy, data, architecture, and adoption.</p>
        </div>
        <div className="solutions-grid">
          {solutions.map((solution) => (
            <Link key={solution.href} to={solution.href} className="solution-link-card">
              <h3>{solution.title}</h3>
              <p>{solution.description}</p>
              <span>Explore service</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Services;
