export type CapabilityRepo = { name: string; url: string; summary: string };

export type Capability = {
  id: string;
  service: string;
  href: string;
  linkLabel: string;
  summary: string;
  deliverables: readonly string[];
  repos: readonly CapabilityRepo[];
};

export const EXPERIENCE_LINE =
  'Our engineers bring more than 25 years of hands-on experience building, shipping and running production software, from .NET Framework systems to AI agents on Azure.';
export const CAPABILITIES_KICKER = 'What you get';
export const CAPABILITIES_HEADING = 'What an embedded engineer brings to your team';
export const CAPABILITIES_INTRO =
  'As forward-deployed engineers we work inside your repos, standups and Azure tenant with your team, deliver the work below, then hand everything over so your people can run it. The open-source projects below are samples of our code, not the limit of what we build.';
export const CAPABILITIES_REPOS_LABEL = 'Sample open-source work:';
export const GITHUB_ORG_URL = 'https://github.com/kdcllc';
export const CAPABILITIES_ORG_LINK_LABEL = 'See all our open-source projects on GitHub';

const repo = (name: string, summary: string): CapabilityRepo => ({ name, url: `${GITHUB_ORG_URL}/${name}`, summary });

export const capabilities: readonly Capability[] = [
  {
    id: 'dotnet',
    service: '.NET application engineering',
    href: '/dotnet-modernization',
    linkLabel: 'See .NET modernization',
    summary:
      'An embedded engineer joins your team to modernize .NET Framework applications onto modern .NET and Azure, one service at a time, while the business keeps running.',
    deliverables: [
      'An upgrade plan ranked by risk and value, agreed with your team',
      'Modernized services shipped through your own pipelines, with tests',
      'Runbooks and architecture decision records your engineers can maintain',
    ],
    repos: [
      repo('CronScheduler.AspNetCore', 'Cron job scheduling for ASP.NET Core and .NET hosted services.'),
      repo('Moedim.Mapper', 'A C# source generator for object mapping at compile time.'),
    ],
  },
  {
    id: 'azure',
    service: 'Azure platform, migration and security',
    href: '/azure-migration-modernization',
    linkLabel: 'See Azure migration and modernization',
    summary:
      'We work in your Azure tenant to move workloads, set up the platform underneath them and lock down access, with infrastructure as code your team keeps.',
    deliverables: [
      'Terraform or Bicep for every resource we create',
      'Identity, secrets and access set up with least privilege',
      'Cost and reliability checks built into your deployment pipeline',
    ],
    repos: [
      repo('Bet.Extensions', 'Extensions that add Kubernetes support to .NET projects.'),
      repo('Moedim.ACA.Sessions', 'A library for dynamic sessions in Azure Container Apps.'),
    ],
  },
  {
    id: 'ai',
    service: 'AI agents and automation',
    href: '/ai-agent-development-azure',
    linkLabel: 'See AI agent development on Azure',
    summary:
      'We build AI agents and automations inside your systems, connected to your data and tools, with evaluation tests that show whether they work before they reach your users.',
    deliverables: [
      'A working agent in your environment early, improved in reviewable increments',
      'Evaluation gates and guardrails your team can run and extend',
      "Model and framework choices that fit your architecture, not a vendor's",
    ],
    repos: [
      repo('Moedim.Mcp.Fabric', 'A Model Context Protocol server that exposes Microsoft Fabric semantic models to AI agents.'),
      repo('skills', 'Agent orchestration and evaluation-gate skills for AI coding agents.'),
    ],
  },
  {
    id: 'web',
    service: 'Web apps and digital publishing',
    href: '/contact',
    linkLabel: 'Tell us about your web or publishing project',
    summary:
      'We build and run web apps, APIs and publishing systems, from streaming and content sites to ebooks, on platforms your team can maintain.',
    deliverables: [
      'Web apps and APIs built in your repos and deployed to your cloud',
      'Content and ebook publishing workflows your staff can run',
      'Monitoring, backups and a handover so nothing depends on one person',
    ],
    repos: [],
  },
  {
    id: 'm365',
    service: 'Microsoft 365 and Copilot',
    href: '/microsoft-copilot-consulting',
    linkLabel: 'See Microsoft Copilot consulting',
    summary:
      'We set up and secure Microsoft 365 for your organization, including nonprofit licensing where you qualify, and prepare it for a safe Copilot rollout.',
    deliverables: [
      'Tenant setup with multi-factor sign-in, backups and access rules',
      'Licensing reviewed so you pay only for what you use',
      'Sharing and permissions cleaned up before Copilot sees your files',
    ],
    repos: [],
  },
  {
    id: 'integrations',
    service: 'Integrations and business systems',
    href: '/contact',
    linkLabel: 'Tell us which systems you need connected',
    summary:
      'We connect the systems your organization already runs on, such as CRM, finance and Microsoft 365, so data moves between them without manual re-entry.',
    deliverables: [
      'Real-time and scheduled integrations with retries and monitoring',
      'Data flows documented from source to destination',
      'Alerts that tell your team when something breaks',
    ],
    repos: [],
  },
];
