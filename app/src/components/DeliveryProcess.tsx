const DeliveryProcess = () => {
  const steps = [
    {
      title: 'Discovery & Readiness',
      description:
        'Align on business goals, inventory systems, and identify where agentic AI or Azure modernization delivers the fastest lift.'
    },
    {
      title: 'Architecture & Migration Plan',
      description:
        'Define target-state architecture, data boundaries, and a phased roadmap for migration, modernization, and AI enablement.'
    },
    {
      title: 'Build & Integrate',
      description:
        'Deliver agentic workflows, cloud-native services, and integrations with secure, observable, and testable patterns.'
    },
    {
      title: 'Deploy & Operationalize',
      description:
        'Ship to Azure with infrastructure-as-code, monitoring, governance, and handoff-ready runbooks.'
    },
    {
      title: 'Enable & Iterate',
      description:
        'Coach teams, document the system, and iterate on performance, safety, and business outcomes.'
    }
  ];

  return (
    <section className="process">
      <div className="container">
        <div className="section-header section-header--center">
          <span className="section-kicker">Delivery process</span>
          <h2 className="section-title">A practical engagement flow from discovery to handoff</h2>
          <p className="section-description">
            A consulting-led workflow that blends agentic AI delivery with Azure migration and modernization.
          </p>
        </div>
        <div className="process-grid">
          {steps.map((step, index) => (
            <div key={step.title} className="process-step">
              <div className="process-step-number">{`0${index + 1}`}</div>
              <h3>{step.title}</h3>
              <p>{step.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default DeliveryProcess;
