import { Link } from 'react-router-dom';
import { driversForPath, stagesForPath, valueDrivers } from '../content/roadmap';

const driverCards = valueDrivers.map((driver, index) => ({
  ...driver,
  step: `Driver ${index + 1}`,
}));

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
          <span className="section-kicker">Five value drivers</span>
          <h2 className="section-title">Every service maps to a readiness stage and a value driver</h2>
          <p className="section-description">
            Progress with AI depends on five areas moving together. Each service below is tagged with the stages it suits
            and the drivers it strengthens, so you can start where your organization is.
          </p>
        </div>
        <div className="services-grid">
          {driverCards.map((driver) => (
            <article key={driver.id} className="service-card">
              <div className="service-card-header">
                <span className="service-stage">{driver.step}</span>
              </div>
              <h3>{driver.name}</h3>
              <p>{driver.summary}</p>
            </article>
          ))}
        </div>
        <div className="solutions-header">
          <h3>Explore the work by the stage you are in</h3>
          <p>Each service starts with the next practical decision for your stage, then connects strategy, data, architecture, and adoption.</p>
        </div>
        <div className="solutions-grid">
          {solutions.map((solution) => (
            <Link key={solution.href} to={solution.href} className="solution-link-card">
              <h3>{solution.title}</h3>
              <p>{solution.description}</p>
              <p className="solution-tags">
                <strong>Stages:</strong> {stagesForPath(solution.href).map((stage) => stage.name).join(', ')}
                <br />
                <strong>Drivers:</strong> {driversForPath(solution.href).map((driver) => driver.name).join(', ')}
              </p>
              <span>Explore service</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Services;
