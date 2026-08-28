const DeliveryProcess = () => {
  const steps = [
    {
      title: 'Start with a measurable use case',
      description:
        'The roadmap begins with one outcome the business can measure, not a broad wish list of AI ideas.',
      outcomes: ['Defined business goal', 'Success metric', 'A realistic first win'],
    },
    {
      title: 'Treat data readiness as the gate',
      description:
        'Data quality, access, governance, and context shape what AI can safely and usefully do.',
      outcomes: ['Data and integration review', 'Governance and access boundaries', 'Readiness gaps made explicit'],
    },
    {
      title: 'Scale through trust and skilling',
      description:
        'Adoption lasts when the experience is trustworthy, humans stay involved, and the team knows how to operate the new model.',
      outcomes: ['Human-in-the-loop operating model', 'Role-based skilling plan', 'Path to broader adoption'],
    },
  ];

  return (
    <section id="approach" className="process">
      <div className="container">
        <div className="section-header section-header--center">
          <span className="section-kicker">How we work</span>
          <h2 className="section-title">A practical path from AI interest to responsible delivery</h2>
          <p className="section-description">
            The journey is intentionally simple: choose a measurable outcome, make the data path explicit, then scale
            the change with trust and skilling.
          </p>
        </div>
        <div className="process-grid">
          {steps.map((step, index) => (
            <article key={step.title} className="process-step">
              <div className="process-step-number">{`0${index + 1}`}</div>
              <span className="process-step-tag">{step.title}</span>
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
