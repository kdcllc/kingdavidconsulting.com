interface Project {
  name: string;
  description: string;
  technologies: string[];
  githubUrl: string;
  highlights: string[];
}

const projects: Project[] = [
  {
    name: 'Moedim.Mcp.Fabric',
    description: 'A published .NET MCP server that exposes Microsoft Fabric semantic models, dataset metadata, and DAX query execution to AI assistants.',
    technologies: ['C#', '.NET', 'MCP', 'Microsoft Fabric', 'DAX'],
    githubUrl: 'https://github.com/kdcllc/Moedim.Mcp.Fabric',
    highlights: [
      'Proves a governed AI pattern over Fabric semantic models instead of raw database access',
      'Exposes schema, dataset details, refresh history, and DAX execution as explicit tools',
      'Supports both stdio and HTTP transport modes for local and deployed MCP usage',
      'Useful sales proof for agentic AI tied to Microsoft data platforms',
    ],
  },
  {
    name: 'hosted-agent-with-skills',
    description: 'A Python scaffold for Microsoft AI Foundry hosted agents with skill packaging, Docker containerization, and Azure deployment scripts.',
    technologies: ['Python', 'Microsoft AI Foundry', 'Azure', 'Docker', 'azd'],
    githubUrl: 'https://github.com/kdcllc/hosted-agent-with-skills',
    highlights: [
      'Shows the mechanics required to move from local agent work to hosted Azure delivery',
      'Includes agent manifest, skill assets, Dockerfile, and CLI-first deployment helpers',
      'Uses Azure Container Registry build flow and azd for repeatable deployment',
      'Useful proof when buyers ask how an Azure-hosted agent would actually be shipped',
    ],
  },
  {
    name: 'Moedim.ACA.Sessions',
    description: 'A C# library for Azure Container Apps dynamic sessions, aimed at secure and isolated code execution inside agent workflows.',
    technologies: ['C#', '.NET', 'Azure Container Apps', 'Agentic AI', 'RBAC'],
    githubUrl: 'https://github.com/kdcllc/Moedim.ACA.Sessions',
    highlights: [
      'Wraps Azure Container Apps code interpreter sessions for .NET applications',
      'Supports isolated Python execution, file handling, and session persistence',
      'Documents the Azure roles and token scopes needed for secure access',
      'Useful proof for controlled sandbox execution instead of risky in-process agent code',
    ],
  },
  {
    name: 'Moedim.AzureVault',
    description: 'A published NuGet package for loading Azure Key Vault secrets into .NET apps using environment-aware prefixes and configuration binding.',
    technologies: ['C#', '.NET', 'Azure Key Vault', 'NuGet', 'Configuration'],
    githubUrl: 'https://github.com/kdcllc/Moedim.AzureVault',
    highlights: [
      'Shows a concrete Key Vault integration pattern for Azure-hosted applications',
      'Supports prefixed secret naming such as dev and prod variants',
      'Demonstrates reload-aware configuration and validation for .NET services',
      'Useful proof for secure configuration management in Azure migration work',
    ],
  },
  {
    name: 'Bet.Extensions.Legacy',
    description: 'A set of NuGet packages that brings modern Microsoft.Extensions patterns into ASP.NET WebForms, MVC4, and WebApi2 applications.',
    technologies: ['C#', '.NET Framework', '.NET', 'Azure App Configuration', 'Feature Management'],
    githubUrl: 'https://github.com/kdcllc/Bet.Extensions.Legacy',
    highlights: [
      'Supports gradual modernization instead of forcing a big-bang rewrite',
      'Adds hosting, dependency injection, options, feature flags, and Azure App Configuration support',
      'Grounded in strangler-pattern migration guidance for legacy estates',
      'Useful proof for modernization engagements where business continuity matters',
    ],
  },
  {
    name: 'AppAuthentication',
    description: 'A dotnet global tool that simulates Azure Managed Identity-style environment variables for local Docker containers that need Azure resource access.',
    technologies: ['C#', '.NET', 'Azure Managed Identity', 'Docker', 'CLI Tool'],
    githubUrl: 'https://github.com/kdcllc/AppAuthentication',
    highlights: [
      'Helps local containers authenticate against Azure resources during development',
      'Targets practical workflows for Key Vault, Blob Storage, and database access',
      'Bridges the gap between local developer experience and Azure identity patterns',
      'Useful proof for implementation support beyond high-level architecture talk',
    ],
  },
];

const Projects = () => {
  return (
    <section id="projects" className="projects">
      <div className="container">
        <div className="section-header section-header--center">
          <span className="section-kicker">Open-source proof</span>
          <h2 className="section-title">Public repos that reinforce implementation credibility</h2>
          <p className="section-description">
            The site should not rely on empty claims. These repositories show shipped NuGet packages, Azure deployment scaffolds, agent infrastructure, and modernization patterns that map to the services being sold.
          </p>
        </div>
        <div className="projects-grid">
          {projects.map((project) => (
            <article key={project.githubUrl} className="project-card">
              <div className="project-header">
                <h3>{project.name}</h3>
                <a
                  href={project.githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="github-link"
                  aria-label={`View ${project.name} on GitHub`}
                >
                  <svg height="24" width="24" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                    <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
                  </svg>
                </a>
              </div>
              <p className="project-description">{project.description}</p>

              <div className="project-highlights">
                <h4>Why it matters</h4>
                <ul>
                  {project.highlights.map((highlight) => (
                    <li key={`${project.name}-${highlight}`}>{highlight}</li>
                  ))}
                </ul>
              </div>

              <div className="project-technologies">
                {project.technologies.map((tech) => (
                  <span key={`${project.name}-${tech}`} className="tech-badge">
                    {tech}
                  </span>
                ))}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Projects;
