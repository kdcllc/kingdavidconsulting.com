import { useNavigate } from 'react-router-dom';

interface CaseStudy {
  icon: string;
  title: string;
  problem: string;
  outcome: string;
  cta: string;
  basedOn: string;
  basedOnUrl?: string;
  tags: string[];
}

const CaseStudies = () => {
  const navigate = useNavigate();

  const caseStudies: CaseStudy[] = [
    {
      icon: '📊',
      title: 'AI Connected to Governed Business Data',
      problem:
        'Teams want to ask questions of their business data using AI, but ad-hoc integrations bypass governance, trusted reporting, and security controls built into Microsoft Fabric.',
      outcome:
        'A reusable integration pattern that lets AI agents query Fabric semantic models through a controlled interface — delivering analytics copilot experiences aligned with existing reporting structures.',
      cta: 'Ideal for teams exploring AI over governed business data in Microsoft environments.',
      basedOn: 'Moedim.Mcp.Fabric',
      basedOnUrl: 'https://github.com/kdcllc/Moedim.Mcp.Fabric',
      tags: ['Microsoft Fabric', 'AI Agents', 'MCP', 'Data Governance', '.NET'],
    },
    {
      icon: '🤖',
      title: 'AI Agent Starter Patterns',
      problem:
        'Teams lose weeks on agent architecture and infrastructure setup before they can validate a single business use case — slowing pilots and increasing the cost of experimentation.',
      outcome:
        'Production-ready patterns for building and configuring AI agents with skills, tools, and deployment-ready structure, cutting time-to-prototype for internal AI workflows.',
      cta: 'Built for teams that want to pilot AI agents without constructing every foundation piece from scratch.',
      basedOn: 'hosted-agent-with-skills · copilot-sdk-agents · agentic-ai-accelerator',
      tags: ['AI Agents', 'Semantic Kernel', 'Azure', '.NET', 'Rapid Prototyping'],
    },
    {
      icon: '⚡',
      title: 'AI-Enabled Development Accelerators',
      problem:
        'AI initiatives start with inconsistent scaffolding, mismatched tooling, and too much setup friction — making it harder to deliver consistent, repeatable prototypes.',
      outcome:
        'Templates and environment accelerators for Python and .NET that establish a shared foundation, reduce setup time, and help teams reach usable prototypes faster with better consistency.',
      cta: 'Designed for teams launching new AI initiatives who need a proven starting point, not a blank slate.',
      basedOn: 'AI-Driven-FastApi-Template · AI-Driven-AspNetCore-Template · AI-Driven-Dev-Env',
      tags: ['Python', '.NET', 'FastAPI', 'Azure', 'Templates'],
    },
  ];

  return (
    <section id="case-studies" className="case-studies">
      <div className="container">
        <h2 className="section-title">Proof in Practice</h2>
        <p className="case-studies-intro">
          Real patterns built from production experience — translated into business value for
          Microsoft and .NET teams.
        </p>
        <div className="case-studies-grid">
          {caseStudies.map((study, index) => (
            <div key={index} className="case-study-card">
              <div className="case-study-icon">{study.icon}</div>
              <h3 className="case-study-title">{study.title}</h3>

              <div className="case-study-block">
                <span className="case-study-label">Challenge</span>
                <p>{study.problem}</p>
              </div>

              <div className="case-study-block case-study-outcome">
                <span className="case-study-label">Outcome</span>
                <p>{study.outcome}</p>
              </div>

              <p className="case-study-cta">{study.cta}</p>

              <div className="case-study-footer">
                <div className="case-study-tags">
                  {study.tags.map((tag, idx) => (
                    <span key={idx} className="case-study-tag">
                      {tag}
                    </span>
                  ))}
                </div>
                {study.basedOnUrl ? (
                  <a
                    href={study.basedOnUrl}
                    className="case-study-based-on"
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`View ${study.basedOn} on GitHub`}
                  >
                    <svg height="14" width="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
                    </svg>
                    {study.basedOn}
                  </a>
                ) : (
                  <span className="case-study-based-on">{study.basedOn}</span>
                )}
              </div>

              <button
                className="case-study-cta-button"
                onClick={() => navigate('/contact')}
              >
                Discuss This Approach
              </button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default CaseStudies;
