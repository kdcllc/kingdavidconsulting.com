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
      'Teams want AI answers from business data, but opening raw warehouse access or ad-hoc SQL paths can bypass the governance already built into Microsoft Fabric semantic models.',
    outcome:
      'A public MCP server pattern that exposes semantic models, schema, dataset details, refresh history, and DAX queries as explicit tools. It proves agents can work through governed Fabric interfaces instead of direct database access.',
    fit: 'Supports the sales story for agentic AI over trusted reporting data when buyers need governed access, not another demo that ignores controls.',
    basedOn: 'Moedim.Mcp.Fabric',
    basedOnUrl: 'https://github.com/kdcllc/Moedim.Mcp.Fabric',
    tags: ['Microsoft Fabric', 'AI Agents', 'MCP', 'Data Governance', '.NET'],
  },
  {
    icon: '🤖',
    title: 'Azure-hosted agent delivery on Microsoft AI Foundry',
    challenge:
      'Many teams can demo an agent locally, but the harder part is packaging skills, containerizing the runtime, and deploying it repeatably into Azure.',
    outcome:
      'A Foundry-ready scaffold with agent manifest, built-in skill assets, Docker packaging, Azure Container Registry build flow, and azd/SDK deployment scripts. It shows a credible path from prototype to hosted Azure agent.',
    fit: 'Useful when buyers want a deployable Azure agent pattern with implementation mechanics an engineering team can actually operate.',
    basedOn: 'hosted-agent-with-skills',
    basedOnUrl: 'https://github.com/kdcllc/hosted-agent-with-skills',
    tags: ['Microsoft AI Foundry', 'Azure', 'Hosted Agents', 'Docker', 'Python'],
  },
  {
    icon: '🔐',
    title: 'Key Vault-backed configuration for Azure apps',
    challenge:
      'Azure applications need environment-specific secrets without hardcoded values, copy-paste config drift, or manual configuration cleanup during deployments.',
    outcome:
      'A reusable .NET Key Vault pattern for loading prefixed secrets such as dev/prod values, validating configuration, and supporting reload behavior. It proves practical secret handling for multi-environment Azure services.',
    fit: 'Supports the Azure app story by showing real implementation support for secure configuration, not just security language on a slide.',
    basedOn: 'Moedim.AzureVault',
    basedOnUrl: 'https://github.com/kdcllc/Moedim.AzureVault',
    tags: ['Azure Key Vault', '.NET', 'NuGet', 'Configuration', 'Microservices'],
  },
  {
    icon: '⚙️',
    title: 'Incremental modernization for older .NET estates',
    challenge:
      'Legacy ASP.NET applications rarely get a clean-slate rewrite budget, but they still need modern dependency injection, configuration, and feature controls to move forward.',
    outcome:
      'NuGet packages that bring Microsoft.Extensions hosting, options, Azure App Configuration, and feature management into WebForms, MVC, and WebApi2 applications. That supports a staged strangler-style modernization path.',
    fit: 'Helps buyers believe the modernization story because it points to concrete migration tooling instead of rewrite rhetoric.',
    basedOn: 'Bet.Extensions.Legacy',
    basedOnUrl: 'https://github.com/kdcllc/Bet.Extensions.Legacy',
    tags: ['Azure Modernization', '.NET Framework', 'Strangler Pattern', 'Azure App Configuration', 'Feature Flags'],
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
