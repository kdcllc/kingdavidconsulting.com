import { ENGAGEMENT_TERMS } from '../content/offers';
import './Home.css';

const steps = [
  {
    title: 'Diagnose',
    description: 'We look at your current systems, risks and goals before proposing anything.',
    get: 'Findings and a scoped, priced next step.',
  },
  {
    title: 'Build in your systems',
    description: 'We work in your repos, standups and tenant, alongside your team.',
    get: 'Working changes in the systems you already run.',
  },
  {
    title: 'Ship to production',
    description: 'We deploy, measure and fix until it works for real users.',
    get: 'A running production workflow with test and evaluation measures.',
  },
  {
    title: 'Hand over',
    description: 'We document what we built and walk your team through it.',
    get: 'Runbooks, architecture decision records and a handover session.',
  },
];

const DeliveryProcess = () => {
  return (
    <section id="approach" className="process">
      <div className="container">
        <div className="section-header section-header--center">
          <span className="section-kicker">Delivery process</span>
          <h2 className="section-title">How embedded engineering works</h2>
          <p className="section-description">
            Forward-deployed means we work inside your team, not beside it. Four steps, and you keep everything at the end.
          </p>
        </div>
        <ol className="process-grid">
          {steps.map((step, index) => (
            <li key={step.title} className="process-step">
              <div className="process-step-number">{`0${index + 1}`}</div>
              <h3>{step.title}</h3>
              <p>{step.description}</p>
              <p className="process-step-get">
                <strong>You get:</strong> {step.get}
              </p>
            </li>
          ))}
        </ol>
        <ul role="list" className="process-terms" aria-label="Engagement terms">
          {ENGAGEMENT_TERMS.map((term) => (
            <li key={term.id}>
              <h3>{term.title}</h3>
              <p>{term.detail}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};

export default DeliveryProcess;
