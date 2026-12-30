import { Link } from 'react-router-dom';
import { WALKTHROUGH_HEADING, WALKTHROUGH_NOTE, engagementFor } from '../content/engagements';
import { PageSection } from '../pages/PageComponents';

const EngagementWalkthrough = ({ path }: { path: string }) => {
  const engagement = engagementFor(path);
  if (!engagement) return null;

  return (
    <PageSection id="walkthrough" kicker="Process" title={WALKTHROUGH_HEADING} description={WALKTHROUGH_NOTE}>
      <ol className="pillar-grid">
        {engagement.steps.map((step) => (
          <li key={step.title} className="pillar-card">
            <p>
              <strong>{step.when}</strong>
            </p>
            <h3>{step.title}</h3>
            <p>{step.happens}</p>
            <p>
              <strong>What you get:</strong> {step.get}
            </p>
          </li>
        ))}
      </ol>
      <p className="section-description">
        See a <Link to={`/sample-deliverables#${engagement.sampleAnchor}`}>sample deliverable for this kind of work</Link>, or compare{' '}
        <Link to="/services">all our services</Link>.
      </p>
    </PageSection>
  );
};

export default EngagementWalkthrough;
