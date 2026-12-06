export type OssProject = {
  name: string;
  url: string;
  license: string;
  summary: string;
  highlights: { name: string; proves: string }[];
};

export const ossProjects: OssProject[] = [
  {
    name: 'kdcllc/skills',
    url: 'https://github.com/kdcllc/skills',
    license: 'MIT',
    summary:
      'MIT-licensed Agent Skills in the open SKILL.md format, validated in CI. Install with npx skills add kdcllc/skills. Works in Claude Code, Cursor, GitHub Copilot, Codex, Windsurf and Gemini CLI.',
    highlights: [
      {
        name: 'agent-kit',
        proves: 'An orchestrator/worker/evaluator multi-agent system with evaluator gates: the system we used to rebuild this site.',
      },
      {
        name: 'agent-composer',
        proves: 'We compose agent workflows as reusable, inspectable building blocks.',
      },
      {
        name: 'orchestration-advisor',
        proves: 'We choose an orchestration approach to fit the task instead of defaulting to one pattern.',
      },
      {
        name: 'Azure Terraform pack',
        proves: 'Four skills covering OIDC pipelines and azurerm upgrades.',
      },
      {
        name: 'azure-rbac-least-privilege',
        proves: 'We design Azure access around least privilege.',
      },
    ],
  },
];

export type Outcome = {
  id: string;
  client: string;
  challenge: string;
  work: string;
  result: string;
  quote?: { text: string; role: string };
};

export const outcomes: Outcome[] = [];
