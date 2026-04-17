interface Project {
  name: string;
  description: string;
  technologies: string[];
  githubUrl: string;
  highlights: string[];
}

const projects: Project[] = [
  {
    name: 'CronScheduler.AspNetCore',
    description: 'A flexible cron job scheduler for ASP.NET Core and .NET applications, designed for self-hosted background task orchestration.',
    technologies: ['C#', '.NET', 'ASP.NET Core', 'Cron', 'Background Jobs'],
    githubUrl: 'https://github.com/kdcllc/CronScheduler.AspNetCore',
    highlights: [
      'Supports cron-based recurring jobs for .NET services',
      'Works with ASP.NET Core hosting and dependency injection',
      'Suitable for self-hosted scheduling scenarios',
      'Built for production-oriented task orchestration',
    ],
  },
  {
    name: 'Moedim.Edgar',
    description: 'A modern .NET library for accessing SEC EDGAR data with support for Model Context Protocol workflows.',
    technologies: ['C#', '.NET', 'MCP', 'SEC EDGAR API', 'Azure'],
    githubUrl: 'https://github.com/kdcllc/Moedim.Edgar',
    highlights: [
      'Provides typed access to SEC filings and company data',
      'Enables MCP-driven integrations for AI agent scenarios',
      'Uses async-friendly patterns for high-throughput calls',
      'Includes practical examples for quick adoption',
    ],
  },
  {
    name: 'Moedim.Mcp.Fabric',
    description: 'An MCP server that exposes Microsoft Fabric Semantic Models as tools for AI agents through REST APIs and DAX queries.',
    technologies: ['C#', '.NET', 'MCP', 'Microsoft Fabric', 'DAX'],
    githubUrl: 'https://github.com/kdcllc/Moedim.Mcp.Fabric',
    highlights: [
      'Exposes Fabric semantic model operations as MCP tools',
      'Supports AI agent workflows via standardized MCP interfaces',
      'Integrates REST-driven execution paths for model queries',
      'Enables DAX-powered analytics access from agent tooling',
    ],
  },
  {
    name: 'ollama-model-manager',
    description: 'A TypeScript-based local model manager for working with Ollama model inventories, workflows, and development tooling.',
    technologies: ['TypeScript', 'Node.js', 'Ollama', 'CLI', 'Local AI'],
    githubUrl: 'https://github.com/kdcllc/ollama-model-manager',
    highlights: [
      'Helps organize and manage local Ollama model catalogs',
      'Supports practical workflows for local AI experimentation',
      'Built with TypeScript for maintainable developer ergonomics',
      'Fits lightweight, developer-first model operations',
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
            The site should not rely on empty claims. These repositories show real work across .NET, Azure-adjacent tooling, AI agent patterns, and Microsoft Fabric integration.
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
