const DeliveryProcess = () => {
  const steps = [
    {
      title: 'Assess AI maturity',
      description:
        'Review workflows, systems, data boundaries, governance, and Azure posture so the current state is explicit before anyone picks a tool.',
      outcomes: ['Current-state readout', 'Readiness blockers and dependencies', 'Clearer definition of what is actually feasible now'],
    },
    {
      title: 'Identify and prioritize use cases',
      description:
        'Compare candidate use cases against business pressure, Microsoft stack fit, implementation complexity, and proof potential.',
      outcomes: ['Prioritized shortlist', 'Use-case templates matched to current systems', 'A recommended path into pilot scope'],
    },
    {
      title: 'Test in sandbox or pilot',
      description:
        'Build controlled working proof with repo-backed patterns for hosted agents, governed access, secure config, and isolated execution where needed.',
      outcomes: ['Pilot or sandbox definition', 'Technical proof tied to public implementation patterns', 'Decision signal for next investment'],
    },
  ];

  return (
    <section className="process">
      <div className="container">
        <div className="section-header section-header--center">
          <span className="section-kicker">3-step readiness journey</span>
          <h2 className="section-title">A scannable path from AI interest to working proof</h2>
          <p className="section-description">
            The journey is intentionally simple: diagnose first, narrow the use case second, then prove it in a controlled
            environment.
          </p>
        </div>
        <div className="process-grid">
          {steps.map((step, index) => (
            <article key={step.title} className="process-step">
              <div className="process-step-number">{`0${index + 1}`}</div>
              <span className="process-step-tag">{`Step ${index + 1}`}</span>
              <h3>{step.title}</h3>
              <p>{step.description}</p>
              <ul className="process-step-points">
                {step.outcomes.map((outcome) => (
                  <li key={outcome}>{outcome}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};

export default DeliveryProcess;
