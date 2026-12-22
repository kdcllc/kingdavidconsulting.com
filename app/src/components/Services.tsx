import { Link } from 'react-router-dom';
import { getOffer, STEWARDSHIP_RATE, type OfferId } from '../content/offers';
import './Home.css';

type Solution = {
  title: string;
  description: string;
  href: string;
  offerId: OfferId;
  note?: string;
};

const solutions: Solution[] = [
  {
    title: 'Azure migration and modernization',
    description: 'Legacy workloads are costly to run and hard to change. We move and modernize them on Azure.',
    href: '/azure-migration-modernization',
    offerId: 'diagnostic-sprint',
  },
  {
    title: 'Microsoft Copilot consulting and rollout',
    description: 'You want Copilot without exposing data it should not see. We check permissions and set guardrails first.',
    href: '/microsoft-copilot-consulting',
    offerId: 'copilot-readiness',
  },
  {
    title: 'AI agent development on Azure',
    description: 'You have a workflow worth automating and need it working in production. We build governed agents with human review.',
    href: '/ai-agent-development-azure',
    offerId: 'production-pilot',
  },
  {
    title: '.NET modernization',
    description: 'An aging .NET application is slowing delivery. We modernize it step by step.',
    href: '/dotnet-modernization',
    offerId: 'diagnostic-sprint',
  },
  {
    title: 'Technology for ministries and nonprofits',
    description: 'Your ministry needs reliable systems on a stewardship budget. We bring the same engineering at a reduced rate.',
    href: '/for-ministries',
    offerId: 'diagnostic-sprint',
    note: STEWARDSHIP_RATE,
  },
  {
    title: 'Azure cost optimization',
    description: 'Your Azure bill keeps growing. We find the waste and put cost controls in place.',
    href: '/azure-cost-optimization',
    offerId: 'azure-cost-review',
  },
];

const Services = () => {
  return (
    <section id="services" className="services">
      <div className="container">
        <div className="section-header section-header--center">
          <span className="section-kicker">Services</span>
          <h2 className="section-title">Do we solve your problem in your stack?</h2>
          <p className="section-description">
            Pick the problem that sounds like yours. Each service starts with a priced entry offer, so you know the first step, the cost and
            the timeline before we begin.
          </p>
        </div>
        <div className="solutions-grid">
          {solutions.map((solution) => (
            <Link key={solution.href} to={solution.href} className="solution-link-card">
              <h3>{solution.title}</h3>
              <p>{solution.description}</p>
              <p className="solution-start">
                <strong>Start with:</strong> {getOffer(solution.offerId).name}
              </p>
              {solution.note ? <p className="solution-start">{solution.note}</p> : null}
              <span>Explore service</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Services;
