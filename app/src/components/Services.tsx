interface ServiceCard {
  icon: string;
  title: string;
  description: string;
  points: string[];
}

const services: ServiceCard[] = [
  {
    icon: '🤖',
    title: 'Agentic AI systems',
    description:
      'Design copilots and agents that can reason, use tools, and work against governed business context instead of acting like isolated demos.',
    points: ['Tool and workflow orchestration', 'Knowledge and RAG patterns', 'Production-minded architecture'],
  },
  {
    icon: '☁️',
    title: 'Azure migration and modernization',
    description:
      'Move applications and supporting services toward Azure with an architecture plan that improves maintainability, hosting choices, and future AI readiness.',
    points: ['Migration planning', 'Modern Azure target-state design', 'Application and platform alignment'],
  },
  {
    icon: '🏢',
    title: 'Microsoft ecosystem implementation',
    description:
      'Connect Azure AI, OpenAI, Search, Document Intelligence, Fabric, and .NET services into delivery patterns teams can actually operate.',
    points: ['Azure AI integration', 'Microsoft Fabric-connected workflows', '.NET and TypeScript delivery support'],
  },
  {
    icon: '🧭',
    title: 'Delivery foundations and governance',
    description:
      'Establish reusable templates, deployment structure, and guardrails so pilots do not stall when it is time to productionize.',
    points: ['Bicep and Azure deployment structure', 'Prompt and workflow safeguards', 'Reusable starter patterns'],
  },
];

const Services = () => {
  return (
    <section id="services" className="services">
      <div className="container">
        <div className="section-header section-header--center">
          <span className="section-kicker">What we help with</span>
          <h2 className="section-title">Services designed to get teams to a confident next step</h2>
          <p className="section-description">
            The offers are intentionally focused: agentic AI delivery, Azure migration and modernization, and the architecture foundations that make both credible.
          </p>
        </div>
        <div className="services-grid">
          {services.map((service) => (
            <article key={service.title} className="service-card">
              <div className="service-icon">{service.icon}</div>
              <h3>{service.title}</h3>
              <p>{service.description}</p>
              <ul className="service-points">
                {service.points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Services;
