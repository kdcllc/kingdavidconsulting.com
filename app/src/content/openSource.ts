/** Public facts about open-source repositories under github.com/kdcllc. No star or download counts: they drift. */
export type OpenSourceRepo = {
  name: string;
  url: string;
  language: string;
  description: string;
  packageUrl?: string;
};

export const OPEN_SOURCE_REPOS: readonly OpenSourceRepo[] = [
  {
    name: 'skills',
    url: 'https://github.com/kdcllc/skills',
    language: 'Shell',
    description: 'AI agent skills for Claude Code, Cursor, GitHub Copilot, Codex and other agents that support skills.',
  },
  {
    name: 'CronScheduler.AspNetCore',
    url: 'https://github.com/kdcllc/CronScheduler.AspNetCore',
    language: 'C#',
    description: 'Cron job scheduler for ASP.NET Core and .NET hosted applications.',
    packageUrl: 'https://www.nuget.org/packages/CronScheduler.AspNetCore',
  },
  {
    name: 'CometD.NetCore.Salesforce',
    url: 'https://github.com/kdcllc/CometD.NetCore.Salesforce',
    language: 'C#',
    description: '.NET Core library for subscribing to Salesforce Platform Events over CometD.',
    packageUrl: 'https://www.nuget.org/packages/CometD.NetCore.Salesforce',
  },
  {
    name: 'CometD.NetCore',
    url: 'https://github.com/kdcllc/CometD.NetCore',
    language: 'C#',
    description: 'CometD client for .NET, for use with Salesforce Platform Events.',
    packageUrl: 'https://www.nuget.org/packages/CometD.NetCore2',
  },
  {
    name: 'Moedim.Mapper',
    url: 'https://github.com/kdcllc/Moedim.Mapper',
    language: 'C#',
    description: 'C# source generator object mapper with convention-based and attribute-based mapping at compile time.',
    packageUrl: 'https://www.nuget.org/packages/Moedim.Mapper',
  },
  {
    name: 'ollama-model-manager',
    url: 'https://github.com/kdcllc/ollama-model-manager',
    language: 'TypeScript',
    description: 'CLI and web UI for managing local Ollama models with hardware-aware recommendations.',
    packageUrl: 'https://www.npmjs.com/package/@kdcllc/ollama-model-manager',
  },
];
