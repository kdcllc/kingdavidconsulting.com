import { Link } from 'react-router-dom';

interface ProofPattern {
  icon: string;
  stage: string;
  title: string;
  template: string;
  proof: string;
  fit: string;
  basedOn: string;
  basedOnUrl?: string;
  tags: string[];
}

const proofPatterns: ProofPattern[] = [
  {
    icon: '🧭',
    stage: 'Step 1 · Assess AI maturity',
    title: 'Agent architecture readiness before a pilot',
    template:
      'Use when the first question is not “Which use case should we ship?” but “What agent patterns, framework choices, and operating model should we understand before a pilot?”',
    proof:
      'agent-framework shows Microsoft-backed patterns for single agents, graph-based workflows, multi-agent orchestration, middleware, and observability across Python and .NET.',
    fit: 'A good starting pattern when the team needs a credible architecture baseline before it ranks pilots or commits to a delivery path.',
    basedOn: 'agent-framework',
    basedOnUrl: 'https://github.com/microsoft/agent-framework',
    tags: ['Readiness', 'Agent Architecture', 'Python', '.NET', 'Observability'],
  },
  {
    icon: '📊',
    stage: 'Step 2 · Identify & prioritize use cases',
    title: 'Chat with governed business data',
    template:
      'Use when teams want a high-value AI use case but need governance, semantic context, and a cleaner path than direct database access.',
    proof:
      'Moedim.Mcp.Fabric exposes semantic models, dataset details, refresh history, and DAX queries as explicit MCP tools so the use case stays grounded in Microsoft Fabric controls.',
    fit: 'A strong candidate when the shortlist includes BI copilots, reporting assistants, or internal Q&A over trusted data.',
    basedOn: 'Moedim.Mcp.Fabric',
    basedOnUrl: 'https://github.com/kdcllc/Moedim.Mcp.Fabric',
    tags: ['Use-Case Template', 'Microsoft Fabric', 'Governed Data', 'MCP'],
  },
  {
    icon: '🤖',
    stage: 'Step 3 · Test in sandbox or pilot',
    title: 'Production-ready multi-agent pilot with observability',
    template:
      'Use when the pilot needs to prove end-to-end orchestration, MCP-based tool access, parallel workflows, and transparent monitoring without inventing custom scaffolding first.',
    proof:
      'azure-trust-agents demonstrates specialized agents (data, risk, compliance, alerting) in sequential/parallel orchestration, MCP tool integration, and OpenTelemetry observability for transparent agent behavior.',
    fit: 'A strong pilot pattern when the team has use cases ready and now needs credible proof of multi-agent delivery, not just single-agent scaffolding.',
    basedOn: 'azure-trust-agents',
    basedOnUrl: 'https://github.com/kdcllc/azure-trust-agents',
    tags: ['Multi-Agent', 'Orchestration', 'MCP', 'Observability', 'Production Ready'],
  },
];

const CaseStudies = () => {
  return (
    <section id="case-studies" className="case-studies">
      <div className="container">
        <div className="section-header section-header--center">
          <span className="section-kicker">Proof library</span>
          <h2 className="section-title">Use-case templates and working proof, organized by journey stage</h2>
          <p className="section-description">
            These patterns stay factual because they are tied to public repos and visible implementation approaches, not
            client stories the site cannot substantiate.
          </p>
        </div>
        <div className="case-studies-grid">
          {proofPatterns.map((pattern) => (
            <article key={pattern.title} className="case-study-card">
              <div className="case-study-icon">{pattern.icon}</div>
              <span className="case-study-stage">{pattern.stage}</span>
              <h3 className="case-study-title">{pattern.title}</h3>

              <div className="case-study-block">
                <span className="case-study-label">Use-case template</span>
                <p>{pattern.template}</p>
              </div>

              <div className="case-study-block case-study-proof">
                <span className="case-study-label">Repo-backed proof</span>
                <p>{pattern.proof}</p>
              </div>

              <p className="case-study-fit">{pattern.fit}</p>

              <div className="case-study-footer">
                <div className="case-study-tags">
                  {pattern.tags.map((tag) => (
                    <span key={tag} className="case-study-tag">
                      {tag}
                    </span>
                  ))}
                </div>
                {pattern.basedOnUrl ? (
                  <a
                    href={pattern.basedOnUrl}
                    className="case-study-based-on"
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`View ${pattern.basedOn} on GitHub`}
                  >
                    <svg height="14" width="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
                    </svg>
                    {pattern.basedOn}
                  </a>
                ) : (
                  <span className="case-study-based-on">Based on public work: {pattern.basedOn}</span>
                )}
              </div>

              <Link className="case-study-cta-button" to="/contact">
                Talk through this pattern
              </Link>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};

export default CaseStudies;
