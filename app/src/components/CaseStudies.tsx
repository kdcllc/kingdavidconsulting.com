import { Link } from 'react-router-dom';

interface CaseStudy {
  icon: string;
  title: string;
  challenge: string;
  outcome: string;
  fit: string;
  basedOn: string;
  basedOnUrl?: string;
  tags: string[];
}

const caseStudies: CaseStudy[] = [
  {
    icon: '📊',
    title: 'Governed AI over Microsoft Fabric data',
    challenge:
      'Teams want AI answers from business data without bypassing the governance, reporting structure, and security controls already living inside Microsoft Fabric.',
    outcome:
      'A reusable integration pattern that lets AI agents work against Fabric semantic models through a controlled interface instead of ad-hoc data access.',
    fit: 'Useful when leadership wants AI access to trusted reporting data without breaking the rules that already protect it.',
    basedOn: 'Moedim.Mcp.Fabric',
    basedOnUrl: 'https://github.com/kdcllc/Moedim.Mcp.Fabric',
    tags: ['Microsoft Fabric', 'AI Agents', 'MCP', 'Data Governance', '.NET'],
  },
  {
    icon: '🤖',
    title: 'Azure-ready agent foundations',
    challenge:
      'Internal AI pilots often burn time on agent scaffolding, tooling decisions, and infrastructure setup before a real business use case is even validated.',
    outcome:
      'Starter patterns that help teams stand up agents with skills, tools, and deployment structure faster, so the discussion can move to workflow fit and adoption.',
    fit: 'Best for teams that want to prototype AI agents without paying the setup tax from scratch every time.',
    basedOn: 'hosted-agent-with-skills · copilot-sdk-agents · agentic-ai-accelerator',
    tags: ['AI Agents', 'Azure', 'Semantic Kernel', '.NET', 'Rapid Prototyping'],
  },
  {
    icon: '⚙️',
    title: 'Reusable AI development accelerators',
    challenge:
      'New AI workstreams stall when every team starts with inconsistent templates, mismatched environments, and no shared delivery baseline.',
    outcome:
      'Shared foundations for Python and .NET AI projects that reduce setup friction and make future modernization or Azure-hosted delivery easier to standardize.',
    fit: 'A strong fit when multiple teams need a repeatable starting point instead of one more one-off prototype.',
    basedOn: 'AI-Driven-FastApi-Template · AI-Driven-AspNetCore-Template · AI-Driven-Dev-Env',
    tags: ['Python', '.NET', 'FastAPI', 'Azure', 'Templates'],
  },
];

const CaseStudies = () => {
  return (
    <section id="case-studies" className="case-studies">
      <div className="container">
        <div className="section-header section-header--center">
          <span className="section-kicker">Working proof</span>
          <h2 className="section-title">Public examples that support the delivery story</h2>
          <p className="section-description">
            These are grounded in projects and patterns already visible in the open, so the proof stays factual while still showing how the work translates into client delivery.
          </p>
        </div>
        <div className="case-studies-grid">
          {caseStudies.map((study) => (
            <article key={study.title} className="case-study-card">
              <div className="case-study-icon">{study.icon}</div>
              <h3 className="case-study-title">{study.title}</h3>

              <div className="case-study-block">
                <span className="case-study-label">Challenge</span>
                <p>{study.challenge}</p>
              </div>

              <div className="case-study-block case-study-outcome">
                <span className="case-study-label">What this enables</span>
                <p>{study.outcome}</p>
              </div>

              <p className="case-study-cta">{study.fit}</p>

              <div className="case-study-footer">
                <div className="case-study-tags">
                  {study.tags.map((tag) => (
                    <span key={tag} className="case-study-tag">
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
                  <span className="case-study-based-on">Based on public work: {study.basedOn}</span>
                )}
              </div>

              <Link className="case-study-cta-button" to="/contact">
                Discuss this approach
              </Link>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};

export default CaseStudies;
