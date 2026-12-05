import { readinessStages } from '../content/roadmap';

const DeliveryProcess = () => {
  const outcomes: Record<string, string[]> = {
    exploring: ['One use case chosen', 'A shared definition of success', 'A realistic view of feasibility'],
    planning: ['Data and platform readiness checked', 'Guardrails and owners named', 'A sequenced plan'],
    implementing: ['A pilot with human review', 'Logging and a testable measure', 'Integrations that hold up'],
    scaling: ['Reusable patterns', 'Cost and ownership visibility', 'Role-based enablement'],
    realizing: ['Outcomes reviewed on a rhythm', 'Governance that keeps pace', 'The next opportunities ranked'],
  };
  const steps = readinessStages.map((stage) => ({
    id: stage.id,
    title: stage.name,
    description: stage.howWeHelp,
    outcomes: outcomes[stage.id] ?? [],
  }));

  return (
    <section id="approach" className="process">
      <div className="container">
        <div className="section-header section-header--center">
          <span className="section-kicker">How we work</span>
          <h2 className="section-title">Five readiness stages, one practical path to results</h2>
          <p className="section-description">
            Organizations move from Exploring to Realizing one stage at a time. We meet you at your current stage and
            work on the next one, not all five at once.
          </p>
        </div>
        <div className="process-grid">
          {steps.map((step, index) => (
            <article key={step.id} className="process-step">
              <div className="process-step-number">{`0${index + 1}`}</div>
              <span className="process-step-tag">{`Stage ${index + 1}`}</span>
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
