/** Posts on the company blog, by route. Titles are copied from each post's page title; keep docs/blog-and-attribution.md in step. */
export type BlogPost = { title: string; url: string };

const BLOG = 'https://tech.kingdavidconsulting.com';

export const BLOG_HEADING = 'From the blog';

export const blogPostsByPath: Record<string, readonly BlogPost[]> = {
  '/azure-migration-modernization': [
    {
      title: 'Introducing Azure RBAC Role Matching SKILL.md: A Practical Path to Least-Privilege Access',
      url: `${BLOG}/introducing-azure-rbac-role-matching-skill-md-a-practical-path-to-least-privilege-access`,
    },
    { title: 'Deploy RavenDB in Azure with azd up', url: `${BLOG}/deploying-ravendb-accelerator-to-azure-container-apps-using-azd-up` },
  ],
  '/microsoft-copilot-consulting': [
    {
      title: 'Forward Deployed Engineers & the Future of Microsoft Consulting',
      url: `${BLOG}/forward-deployed-engineer-microsoft-partner-consulting`,
    },
  ],
  '/ai-agent-development-azure': [
    { title: 'Design Patterns in Agentic AI Systems', url: `${BLOG}/design-patterns-for-agentic-ai-systems` },
    {
      title: 'Prompt Chaining in C# with Microsoft Agent Framework: Best Practices',
      url: `${BLOG}/ai-agentic-design-pattern-prompt-chaining`,
    },
    {
      title: 'AI-Driven Access to SEC Filings with Moedim.Edgar',
      url: `${BLOG}/turning-sec-filings-into-ai-fuel-inside-moedimedgars-mcp-powered-gateway-to-edgar`,
    },
  ],
  '/dotnet-modernization': [
    {
      title: 'Switching AutoMapper to Moedim: Efficient Solution',
      url: `${BLOG}/migrate-from-automapper-to-moedimmapper-faster-safer-easier-to-debug`,
    },
    {
      title: 'Simplify .NET Task Scheduling with CronScheduler',
      url: `${BLOG}/simplifying-task-scheduling-in-net-core-with-cronscheduleraspnetcore-and-generative-ai`,
    },
  ],
  '/for-ministries': [
    { title: 'How to Hire a Forward Deployed Engineer: 90-Day Plan', url: `${BLOG}/how-to-hire-a-forward-deployed-engineer` },
  ],
  '/azure-cost-optimization': [
    {
      title: 'Boost Dev Workflow with Azure AI Agents Tools',
      url: `${BLOG}/streamline-your-dev-workflow-with-azure-ai-cli-and-ai-agents-boost-productivity-and-cut-costs`,
    },
    { title: 'AI Job Scheduling in Azure Containers', url: `${BLOG}/scheduling-generative-ai-jobs-inside-azure-container-apps` },
  ],
  '/agent-kit': [
    { title: 'Why I Built agent-kit: Multi-Agent Orchestration for AI Coding', url: `${BLOG}/why-i-built-agent-kit` },
    { title: 'How agent-kit Built Shir: Multi-Agent AI Development', url: `${BLOG}/how-agent-kit-built-shir` },
    {
      title: 'Turn your AI coding assistant into a disciplined engineering team, with the people who built the kit.',
      url: `${BLOG}/agent-kit-for-teams-announcing-commercial-support-for-kdcllc-skills`,
    },
  ],
};
