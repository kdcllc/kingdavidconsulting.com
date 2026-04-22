interface Project {
  stage: string;
  name: string;
  description: string;
  proofPattern: string;
  technologies: string[];
  githubUrl: string;
  highlights: string[];
}

const projects: Project[] = [
  {
    stage: 'Step 1 · Assess AI maturity',
    name: 'agent-framework',
    description:
      "Microsoft's open framework for building, orchestrating, and deploying AI agents across Python and .NET, including graph-based workflows, middleware, and observability patterns.",
    proofPattern:
      'Useful when readiness depends on understanding the architecture choices, workflow patterns, and migration path before a team commits to a pilot.',
    technologies: ['Python', 'C#', '.NET', 'Microsoft Agent Framework', 'OpenTelemetry'],
    githubUrl: 'https://github.com/microsoft/agent-framework',
    highlights: [
      'Shows the progression from simple agents to graph-based and multi-agent workflows',
      'Supports both Python and .NET, which helps assess fit against an existing Microsoft-heavy stack',
      'Includes migration guidance from Semantic Kernel and AutoGen for teams evaluating how much change a pilot would require',
    ],
  },
  {
    stage: 'Step 2 · Identify & prioritize use cases',
    name: 'Moedim.Mcp.Fabric',
    description:
      'A published .NET MCP server that exposes Microsoft Fabric semantic models, dataset metadata, and DAX query execution to AI assistants.',
    proofPattern: 'Useful when a high-value use case is “chat with governed business data” instead of opening raw database access.',
    technologies: ['C#', '.NET', 'MCP', 'Microsoft Fabric', 'DAX'],
    githubUrl: 'https://github.com/kdcllc/Moedim.Mcp.Fabric',
    highlights: [
      'Proves a governed AI pattern over Fabric semantic models instead of raw database access',
      'Exposes schema, dataset details, refresh history, and DAX execution as explicit tools',
      'Supports both stdio and HTTP transport modes for local and deployed MCP usage',
    ],
  },
  {
    stage: 'Step 3 · Test in sandbox or pilot',
    name: 'azure-trust-agents',
    description:
      'Hands-on hackathon challenges for building production-ready multi-agent compliance workflows using Microsoft Agent Framework, MCP integration, parallel execution, and OpenTelemetry observability.',
    proofPattern: 'Useful when a pilot must prove end-to-end multi-agent delivery: orchestration, tool integration, parallel workflows, and enterprise observability without custom scaffolding.',
    technologies: ['Python', 'Microsoft Agent Framework', 'MCP', 'OpenTelemetry', 'Azure Container Apps'],
    githubUrl: 'https://github.com/kdcllc/azure-trust-agents',
    highlights: [
      'Demonstrates multi-agent orchestration with specialized agents (data, risk, compliance, alerting) in sequential and parallel patterns',
      'Proves MCP integration pattern for agents to safely interact with external systems and business data',
      'Includes production observability setup using OpenTelemetry and Azure Application Insights for transparent agent behavior',
    ],
  },
];

const Projects = () => {
  return (
    <section id="projects" className="projects">
      <div className="container">
        <div className="section-header section-header--center">
          <span className="section-kicker">Repo-backed trust</span>
          <h2 className="section-title">Public repos mapped to the 3-step readiness journey</h2>
          <p className="section-description">
            Instead of generic proof language, these repositories show how the work maps to readiness diagnostics,
            use-case prioritization, and controlled pilot execution.
          </p>
        </div>
        <div className="projects-grid">
          {projects.map((project) => (
            <article key={project.githubUrl} className="project-card">
              <div className="project-meta">
                <span className="project-stage-badge">{project.stage}</span>
              </div>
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
              <p className="project-proof-note">{project.proofPattern}</p>

              <div className="project-highlights">
                <h4>What the repo proves</h4>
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
