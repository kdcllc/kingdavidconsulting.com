const steps = [
  {
    title: 'Clarify the business problem',
    description:
      'Start with the workflow, system constraints, and buyer urgency so the solution is tied to a real decision—not generic AI enthusiasm.',
  },
  {
    title: 'Shape the Azure and AI architecture',
    description:
      'Map the target state, data flow, hosting choices, and integration points before build work starts, especially when modernization or migration is involved.',
  },
  {
    title: 'Build with reusable foundations',
    description:
      'Use practical accelerators, open-source patterns, and clear delivery slices to move from prototype to production-ready implementation faster.',
  },
  {
    title: 'Handoff with a path forward',
    description:
      'Leave the team with working software, deployment structure, and a clearer roadmap for the next phase instead of a dead-end pilot.',
  },
];

const DeliveryProcess = () => {
  return (
    <section className="process">
      <div className="container">
        <div className="section-header section-header--center">
          <span className="section-kicker">How delivery works</span>
          <h2 className="section-title">A practical path from idea to implementation</h2>
          <p className="section-description">
            The emphasis is simple: reduce ambiguity early, make the architecture credible, and keep momentum toward a working result.
          </p>
        </div>
        <div className="process-grid">
          {steps.map((step, index) => (
            <article key={step.title} className="process-step">
              <span className="process-step-number">0{index + 1}</span>
              <h3>{step.title}</h3>
              <p>{step.description}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};

export default DeliveryProcess;
