export type ReadinessStage = {
  id: string;
  name: string;
  signals: string[];
  howWeHelp: string;
  relatedServicePaths: string[];
};

export type ValueDriver = {
  id: string;
  name: string;
  summary: string;
  relatedServicePaths: string[];
};

export const ROADMAP_SOURCE: { title: string; publisher: string; url: string | null } = {
  title: 'The AI Strategy Roadmap: How organizations are achieving Frontier Transformation',
  publisher: 'Microsoft',
  url: 'https://www.microsoft.com/en-us/microsoft-cloud/blog/2026/07/21/the-ai-strategy-roadmap-five-drivers-of-successful-ai-transformation/',
};

export const readinessStages: ReadinessStage[] = [
  {
    id: 'exploring',
    name: 'Exploring',
    signals: [
      'People are trying AI tools on their own, but nobody owns the effort.',
      'You have a long list of ideas and no agreed way to rank them.',
      'Leadership wants to know what is realistic before committing budget.',
    ],
    howWeHelp:
      'We narrow the field to one use case that matters, define how success would be measured, and give leadership a plain-language view of what is feasible with your current data and platforms.',
    relatedServicePaths: ['/ai-strategy-roadmap', '/microsoft-copilot-consulting', '/for-ministries'],
  },
  {
    id: 'planning',
    name: 'Planning',
    signals: [
      'A sponsor and a target use case exist, but the plan is still a draft.',
      'Nobody has checked whether the data behind the idea is accessible and trustworthy.',
      'Security, legal, and IT have not yet weighed in on the approach.',
    ],
    howWeHelp:
      'We turn the chosen use case into a sequenced plan: data and platform readiness checks, architecture options, guardrails, and an honest estimate of effort, so the first build starts on solid ground.',
    relatedServicePaths: ['/ai-strategy-roadmap', '/azure-migration-modernization', '/dotnet-modernization'],
  },
  {
    id: 'implementing',
    name: 'Implementing',
    signals: [
      'A pilot is being built, and a small group of users is ready to try it.',
      'Integrations with existing systems are the hard part right now.',
      'You need reviewers and approval steps designed into the workflow.',
    ],
    howWeHelp:
      'We build or guide the pilot with logging, human review, and a testable success measure, and we modernize the supporting applications and cloud foundation it depends on.',
    relatedServicePaths: ['/ai-agent-development-azure', '/dotnet-modernization', '/azure-migration-modernization'],
  },
  {
    id: 'scaling',
    name: 'Scaling',
    signals: [
      'One pilot has shown value and other teams are asking for the same thing.',
      'Cloud and AI spend is rising faster than anyone can explain.',
      'Ownership, support, and policy have not caught up with usage.',
    ],
    howWeHelp:
      'We help you repeat what worked: shared patterns, clear ownership, cost visibility, role-based enablement, and a rollout order that adds one use case at a time.',
    relatedServicePaths: ['/azure-cost-optimization', '/azure-migration-modernization', '/microsoft-copilot-consulting'],
  },
  {
    id: 'realizing',
    name: 'Realizing',
    signals: [
      'AI is part of how several teams normally work, not a side project.',
      'You track outcomes against targets and review them on a regular rhythm.',
      'The question has shifted from whether to use AI to where to extend it next.',
    ],
    howWeHelp:
      'We keep the gains durable: periodic reviews of results and spend, governance that evolves with new capabilities, and a short list of the next opportunities worth funding.',
    relatedServicePaths: ['/azure-cost-optimization', '/ai-agent-development-azure', '/microsoft-copilot-consulting'],
  },
];

export const valueDrivers: ValueDriver[] = [
  {
    id: 'business-strategy',
    name: 'Business strategy',
    summary: 'Tie AI to an outcome the business already cares about, with an owner, a measure, and a reason to fund it.',
    relatedServicePaths: ['/ai-strategy-roadmap', '/microsoft-copilot-consulting', '/azure-cost-optimization', '/for-ministries'],
  },
  {
    id: 'technology-data-strategy',
    name: 'Technology and data strategy',
    summary: 'Make sure the platforms, integrations, and data behind a use case are ready before people depend on its answers.',
    relatedServicePaths: ['/azure-migration-modernization', '/dotnet-modernization', '/ai-agent-development-azure'],
  },
  {
    id: 'ai-strategy-experience',
    name: 'AI strategy and experience',
    summary: 'Design how people and AI share the work, including where a human reviews, approves, or overrides.',
    relatedServicePaths: ['/ai-agent-development-azure', '/microsoft-copilot-consulting'],
  },
  {
    id: 'organization-culture',
    name: 'Organization and culture',
    summary: 'Build the skills, roles, and habits that let teams use AI with confidence rather than avoid it.',
    relatedServicePaths: ['/microsoft-copilot-consulting', '/for-ministries'],
  },
  {
    id: 'ai-governance-security',
    name: 'AI governance and security',
    summary: 'Set the access rules, review steps, and monitoring that keep AI use safe, accountable, and auditable.',
    relatedServicePaths: ['/azure-migration-modernization', '/azure-cost-optimization', '/ai-agent-development-azure', '/microsoft-copilot-consulting'],
  },
];

export const stagesForPath = (path: string): ReadinessStage[] =>
  readinessStages.filter((stage) => stage.relatedServicePaths.includes(path));

export const driversForPath = (path: string): ValueDriver[] =>
  valueDrivers.filter((driver) => driver.relatedServicePaths.includes(path));
