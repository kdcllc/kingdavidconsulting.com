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
    stage: 'Value driver · Business strategy',
    name: 'Outcome focus',
    description: 'The strategy begins by narrowing the conversation to one measurable business outcome and one owner for the work.',
    proofPattern:
      'Useful when the organization needs focus before it turns to tools, architecture, or implementation details.',
    technologies: ['Strategy', 'Alignment', 'Decision', 'Scope'],
    githubUrl: 'https://github.com/microsoft/agent-framework',
    highlights: [
      'Turns broad AI interest into one clear use case',
      'Creates a shared definition of success',
      'Prevents early overinvestment in disconnected experiments',
    ],
  },
  {
    stage: 'Value driver · Technology and data strategy',
    name: 'Data readiness',
    description: 'Data readiness determines what can scale, what must be governed, and what should wait.',
    proofPattern: 'Useful when the work depends on trusted access, context, and boundaries around the data layer.',
    technologies: ['Data', 'Governance', 'Access', 'Context'],
    githubUrl: 'https://github.com/kdcllc/Moedim.Mcp.Fabric',
    highlights: [
      'Makes the data layer part of the strategy',
      'Highlights governance and access as first-order concerns',
      'Keeps the strategy tied to implementation reality',
    ],
  },
  {
    stage: 'Value driver · Organization and culture',
    name: 'Human-centered rollout',
    description: 'Adoption depends on trust, explicit guardrails, and role-based skilling so teams can use the system with confidence.',
    proofPattern: 'Useful when the rollout must prove people can adopt the change, not just that the model can answer prompts.',
    technologies: ['Adoption', 'Trust', 'Governance', 'Skilling'],
    githubUrl: 'https://github.com/kdcllc/azure-trust-agents',
    highlights: [
      'Shows why human-in-the-loop design matters',
      'Connects governance to adoption',
      'Frames skilling as part of the operating model',
    ],
  },
];

const Projects = () => {
  return (
    <section id="projects" className="projects">
      <div className="container">
        <div className="section-header section-header--center">
          <span className="section-kicker">Public delivery examples</span>
          <h2 className="section-title">Examples that make the delivery approach tangible</h2>
          <p className="section-description">Public projects and working patterns that show the technical and operational concerns the practice brings to client work.</p>
        </div>
        <div className="projects-grid">
          {projects.map((project) => (
            <article key={project.githubUrl} className="project-card">
              <div className="project-meta">
                <span className="project-stage-badge">{project.stage}</span>
              </div>
              <div className="project-header">
                <h3>{project.name}</h3>
                <span className="github-link" aria-hidden="true" />
              </div>
              <p className="project-description">{project.description}</p>
              <p className="project-proof-note">{project.proofPattern}</p>

              <div className="project-highlights">
                <h4>What this supports</h4>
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