/** Blank templates for /sample-deliverables. They describe the shape of a deliverable and contain no client data. */

export type DeliverableTemplate = {
  id: string;
  name: string;
  servicePath: string;
  serviceLabel: string;
  intro: string;
  outline: { heading: string; items: string[] }[];
};

export const TEMPLATE_LABEL = 'template — no client data';

export const deliverablesIntro: string[] = [
  'Each outline below is an empty form, not a case study. There are no client names, systems or results in it. During an engagement we fill the relevant form with evidence gathered inside your repos and tenant, review it with the people who own the decision and leave the finished document with your team.',
  'Copy the headings into your own repository or wiki, delete what does not apply and add the rules your organization already follows. A template is useful when it forces a clear answer and an owner for each line. Where you cannot answer, write that down too: an unknown that is recorded can be investigated before it causes a failed deployment or a surprise on the bill.',
];

export const deliverableTemplates: DeliverableTemplate[] = [
  {
    id: 'cost-review',
    name: 'Azure cost review findings',
    servicePath: '/azure-cost-optimization',
    serviceLabel: 'Azure cost optimization',
    intro:
      'The findings report turns a bill into a short list of decisions. Each finding names the resource, the evidence, the change, its risk and the person who has to approve it, so that nothing is switched off on a guess.',
    outline: [
      {
        heading: 'Scope and data used',
        items: [
          'Subscriptions and resource groups reviewed, and those left out with the reason',
          'Billing period examined and any unusual events inside it',
          'Sources: cost management exports, resource metrics and tagging data',
        ],
      },
      {
        heading: 'Spend summary',
        items: [
          'Spend by service, environment and owning team',
          'Untagged or unowned spend that needs a named owner',
          'Commitments already in place and how fully they are used',
        ],
      },
      {
        heading: 'Findings ranked by savings',
        items: [
          'Resource, current configuration and the evidence that it is wasteful',
          'Recommended change, estimated effect and how that estimate was made',
          'Risk to availability or performance, and how to roll the change back',
          'Owner, effort and whether the change needs a maintenance window',
        ],
      },
      {
        heading: 'Cost-control plan',
        items: [
          'Budgets and alerts to create, with who receives them',
          'Tagging and policy rules that stop the same waste returning',
          'A review rhythm and the person who runs it',
        ],
      },
    ],
  },
  {
    id: 'migration-readiness',
    name: 'Migration readiness checklist',
    servicePath: '/azure-migration-modernization',
    serviceLabel: 'Azure migration and modernization',
    intro:
      'The checklist is completed for each application before a move is scheduled. An unanswered line is a risk to record, not a box to skip, and the outcome is a decision about how and when to move.',
    outline: [
      {
        heading: 'Application and ownership',
        items: [
          'Business owner and technical owner are named',
          'Purpose, users and the hours when an outage hurts most',
          'Source code is available and builds from a clean machine',
        ],
      },
      {
        heading: 'Dependencies and data',
        items: [
          'Databases, file shares, queues and scheduled jobs listed',
          'Inbound and outbound integrations, including certificates and fixed addresses',
          'Data classification, retention rules and where the data is allowed to live',
        ],
      },
      {
        heading: 'Identity, network and operations',
        items: [
          'How users and services sign in today and how they will after the move',
          'Network paths, name resolution and firewall rules that must exist first',
          'Backup, restore, monitoring and on-call arrangements, with a tested restore',
        ],
      },
      {
        heading: 'Decision and cutover',
        items: [
          'Chosen path: rehost, replatform, refactor, replace or retire, with the reason',
          'Cutover steps, rollback point and who can call a rollback',
          'Acceptance checks the owner will run before the old system is switched off',
        ],
      },
    ],
  },
  {
    id: 'ai-go-no-go',
    name: 'AI agent go/no-go evaluation',
    servicePath: '/ai-agent-development-azure',
    serviceLabel: 'Azure AI agent development',
    intro:
      'The evaluation is agreed before the agent is built, so that the decision at the end of a pilot rests on measures chosen in advance rather than on how good a demonstration felt.',
    outline: [
      {
        heading: 'Workflow under test',
        items: [
          'The task the agent performs, who asks for it and what happens to the result',
          'Tools and data the agent may use, and actions it must never take',
          'Steps that require a person to approve before anything changes',
        ],
      },
      {
        heading: 'Test set and measures',
        items: [
          'Examples drawn from real work, including awkward and hostile inputs',
          'What counts as correct, partly correct and harmful',
          'Thresholds for accuracy, response time and cost per task, set by the owner',
        ],
      },
      {
        heading: 'Safety and operations',
        items: [
          'Permission checks confirmed with accounts that should be refused',
          'Logging, tracing and how a bad answer is reported and investigated',
          'How to switch the agent off and continue the work by hand',
        ],
      },
      {
        heading: 'Decision',
        items: [
          'Result against each threshold, with examples of failures',
          'Go, go with conditions, or no-go, and the person who decides',
          'What must change and when the evaluation is repeated',
        ],
      },
    ],
  },
  {
    id: 'decision-record',
    name: 'Architecture decision record',
    servicePath: '/dotnet-modernization',
    serviceLabel: '.NET modernization',
    intro:
      'One short record per decision, kept in the repository beside the code it explains, so a later developer can see why a choice was made.',
    outline: [
      { heading: 'Context', items: ['The problem and the constraints that apply', 'What happens if nothing is decided'] },
      { heading: 'Options', items: ['Each option considered, with its costs and risks', 'Why the rejected options were rejected'] },
      {
        heading: 'Decision and consequences',
        items: ['The choice, the date and who agreed', 'What becomes easier, what becomes harder and when to revisit'],
      },
    ],
  },
];
